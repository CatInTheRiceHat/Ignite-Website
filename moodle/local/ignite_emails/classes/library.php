<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_emails;

defined('MOODLE_INTERNAL') || die();

/**
 * Email Studio's shared library: templates in one table, uploaded pictures in Moodle's file store.
 * It stores and returns what the editor saves. It builds no email and sends nothing.
 */
final class library {
    public const CAPABILITY = 'local/ignite_emails:manage';
    public const COMPONENT = 'local_ignite_emails';
    public const TABLE = 'local_ignite_emails_tpl';
    /** Pictures uploaded in Email Studio. They are public, because an email is read outside Moodle. */
    public const FILEAREA = 'art';
    /** The website that serves Ignite's own artwork, which is the address exported emails use too. */
    public const ARTWORK_SITE = 'https://ignitefindyourfire.org';
    /** A long email is about 20 KB of JSON, so this is generous. */
    public const MAX_TEMPLATE_BYTES = 524288;
    /** After the editor has scaled a picture down. Large files slow an inbox and trip spam filters. */
    public const MAX_PICTURE_BYTES = 4194304;
    /** The only kinds every email app shows, with the file ending each is saved under. */
    private const PICTURE_TYPES = [IMAGETYPE_PNG => 'png', IMAGETYPE_JPEG => 'jpg', IMAGETYPE_GIF => 'gif'];

    /** Carry out one request from Email Studio's page. The caller has already checked the permission. */
    public static function handle(string $action, array $details): array {
        switch ($action) {
            case 'ping':
                return ['ok' => true];
            case 'list':
                return self::templates();
            case 'save':
                return self::save($details);
            case 'remove':
                return self::remove($details);
            case 'restore':
                return self::restore($details);
            case 'pictures':
                return self::pictures();
            case 'addpicture':
                return self::add_picture($details);
            case 'removepicture':
                return self::remove_picture($details);
        }
        throw new \moodle_exception('badaction', self::COMPONENT);
    }

    /** The site Ignite's artwork is loaded from. A forced setting can point somewhere else for a test site. */
    public static function artwork_site(): string {
        $site = trim((string)get_config(self::COMPONENT, 'artworksite'));
        return rtrim($site !== '' ? $site : self::ARTWORK_SITE, '/');
    }

    /** Every saved template, newest first, and the starter templates that were deleted. */
    private static function templates(): array {
        global $DB;
        $templates = [];
        $removed = [];
        foreach ($DB->get_records(self::TABLE, null, 'timemodified DESC, id DESC') as $row) {
            if ($row->deleted) {
                $removed[] = $row->templateid;
            } else if (is_array(json_decode((string)$row->data, true))) {
                // The JSON goes back as text, untouched: decoding and re-encoding in PHP turns {} into [].
                $templates[] = ['id' => $row->templateid, 'revision' => (int)$row->revision,
                    'modified' => (int)$row->timemodified, 'template' => (string)$row->data];
            }
        }
        return ['templates' => $templates, 'removed' => $removed];
    }

    private static function template_id($value): string {
        if (!is_string($value) || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $value)) {
            throw new \moodle_exception('badtemplate', self::COMPONENT);
        }
        return $value;
    }

    /**
     * Save one template. "base" is the revision the editor started from: when someone else has saved
     * since then, the save is refused so their work is not overwritten without anyone noticing.
     */
    private static function save(array $details): array {
        global $DB;
        $id = self::template_id($details['id'] ?? null);
        $json = $details['template'] ?? null;
        if (!is_string($json)) {
            throw new \moodle_exception('badtemplate', self::COMPONENT);
        }
        if (strlen($json) > self::MAX_TEMPLATE_BYTES) {
            throw new \moodle_exception('templatetoolarge', self::COMPONENT);
        }
        $template = json_decode($json, true);
        if (!is_array($template) || ($template['id'] ?? null) !== $id || !is_array($template['blocks'] ?? null)) {
            throw new \moodle_exception('badtemplate', self::COMPONENT);
        }
        $now = time();
        $row = $DB->get_record(self::TABLE, ['templateid' => $id]);
        if ($row && !$row->deleted && (int)$row->revision !== (int)($details['base'] ?? 0)) {
            throw new \moodle_exception('conflict', self::COMPONENT);
        }
        if ($row) {
            $row->data = $json;
            $row->deleted = 0;
            $row->revision = (int)$row->revision + 1;
            $row->timemodified = $now;
            $DB->update_record(self::TABLE, $row);
        } else {
            $row = (object)['templateid' => $id, 'revision' => 1, 'deleted' => 0, 'data' => $json,
                'timecreated' => $now, 'timemodified' => $now];
            $DB->insert_record(self::TABLE, $row);
        }
        return ['revision' => (int)$row->revision, 'modified' => $now];
    }

    /** Delete a template. A deleted starter leaves a marker, or it would come straight back from the code. */
    private static function remove(array $details): array {
        global $DB;
        $id = self::template_id($details['id'] ?? null);
        $row = $DB->get_record(self::TABLE, ['templateid' => $id]);
        if (empty($details['starter'])) {
            $DB->delete_records(self::TABLE, ['templateid' => $id]);
        } else if ($row) {
            $row->data = null;
            $row->deleted = 1;
            $row->revision = (int)$row->revision + 1;
            $row->timemodified = time();
            $DB->update_record(self::TABLE, $row);
        } else {
            $now = time();
            $DB->insert_record(self::TABLE, (object)['templateid' => $id, 'revision' => 1, 'deleted' => 1, 'data' => null,
                'timecreated' => $now, 'timemodified' => $now]);
        }
        return ['removed' => true];
    }

    /** Bring back deleted starters by clearing their markers. Saved templates are never touched. */
    private static function restore(array $details): array {
        global $DB;
        foreach ((array)($details['ids'] ?? []) as $id) {
            $DB->delete_records(self::TABLE, ['templateid' => self::template_id($id), 'deleted' => 1]);
        }
        return ['restored' => true];
    }

    /** Every uploaded picture, newest first. */
    private static function pictures(): array {
        $context = \context_system::instance();
        $pictures = [];
        foreach (get_file_storage()->get_area_files($context->id, self::COMPONENT, self::FILEAREA, false,
                'timecreated DESC, itemid DESC', false) as $file) {
            $pictures[] = self::describe($file);
        }
        return $pictures;
    }

    private static function describe($file): array {
        $size = $file->get_imageinfo();
        return [
            'id' => (string)$file->get_itemid(),
            'name' => $file->get_filename(),
            'type' => $file->get_mimetype(),
            'url' => \moodle_url::make_pluginfile_url($file->get_contextid(), self::COMPONENT, self::FILEAREA,
                $file->get_itemid(), '/', $file->get_filename())->out(false),
            'width' => (int)($size['width'] ?? 0),
            'height' => (int)($size['height'] ?? 0),
            'bytes' => (int)$file->get_filesize(),
            'created' => (int)$file->get_timecreated(),
        ];
    }

    /** Keep an uploaded picture. Only real PNG, JPG and GIF files are accepted, whatever the file is called. */
    private static function add_picture(array $details): array {
        $content = base64_decode((string)($details['content'] ?? ''), true);
        if ($content === false || $content === '') {
            throw new \moodle_exception('badpicture', self::COMPONENT);
        }
        if (strlen($content) > self::MAX_PICTURE_BYTES) {
            throw new \moodle_exception('picturetoolarge', self::COMPONENT);
        }
        $size = @getimagesizefromstring($content);
        if (!$size || !isset(self::PICTURE_TYPES[$size[2]])) {
            throw new \moodle_exception('badpicture', self::COMPONENT);
        }
        // The name becomes part of a web address inside an email, so it is kept to plain letters and numbers.
        $name = pathinfo((string)($details['name'] ?? ''), PATHINFO_FILENAME);
        $name = trim((string)preg_replace('/[^A-Za-z0-9_-]+/', '-', $name), '-');
        $name = substr($name !== '' ? $name : 'picture', 0, 80) . '.' . self::PICTURE_TYPES[$size[2]];

        $context = \context_system::instance();
        $storage = get_file_storage();
        do {
            $itemid = random_int(100000000, 999999999);
        } while ($storage->get_area_files($context->id, self::COMPONENT, self::FILEAREA, $itemid, 'id', false));
        return self::describe($storage->create_file_from_string(['contextid' => $context->id, 'component' => self::COMPONENT,
            'filearea' => self::FILEAREA, 'itemid' => $itemid, 'filepath' => '/', 'filename' => $name], $content));
    }

    /** Remove an uploaded picture, unless a saved template still shows it: that email would lose its picture. */
    private static function remove_picture(array $details): array {
        global $DB;
        $itemid = (int)($details['id'] ?? 0);
        $context = \context_system::instance();
        $files = get_file_storage()->get_area_files($context->id, self::COMPONENT, self::FILEAREA, $itemid, 'id', false);
        if ($files) {
            $address = '/' . self::COMPONENT . '/' . self::FILEAREA . '/' . $itemid . '/';
            foreach ($DB->get_records(self::TABLE, ['deleted' => 0]) as $row) {
                if (strpos((string)$row->data, $address) !== false) {
                    $template = json_decode((string)$row->data, true);
                    throw new \moodle_exception('pictureinuse', self::COMPONENT, '', (string)($template['name'] ?? $row->templateid));
                }
            }
        }
        foreach ($files as $file) {
            $file->delete();
        }
        return ['removed' => true];
    }
}
