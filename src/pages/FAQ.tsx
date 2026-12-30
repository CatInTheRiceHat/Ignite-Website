import { Link } from 'react-router-dom';
import { faqAnchor, programFaqs } from '../data/program';

const FAQ = () => {


  return (
    <div className="bg-[var(--bg-cream)]">
      {/* Page Header */}
      <section className="bg-[var(--primary-orange)] py-20 text-white text-center shadow-lg relative overflow-hidden">
        <div className="absolute inset-y-0 right-0 w-full md:w-[46%] pointer-events-none opacity-20 sm:opacity-25 md:opacity-30">
          <img
            src="/mascots/Puzzled.webp"
            alt=""
            className="h-full w-full object-contain object-right-bottom"
            loading="lazy"
          />
        </div>
        <div className="container mx-auto px-4 relative z-10">
          <h1 className="text-5xl md:text-7xl font-rammetto text-white">FAQ</h1>
          <p className="text-xl md:text-2xl opacity-90 mt-4 leading-relaxed">Got questions? We've got answers.</p>
        </div>
      </section>

      {/* FAQ Grid */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {programFaqs.map((faq, index) => (
              <div key={index} id={faqAnchor(faq.question)} className={`scroll-mt-[calc(var(--header)+1rem)] ${faq.lists || (index === programFaqs.length - 1 && programFaqs.length % 2 === 0) ? 'md:col-span-2 ' : ''}bg-white p-10 rounded-[2.5rem] shadow-sm hover:shadow-xl transition-all border-l-[12px] border-[var(--primary-orange)] group`}>
                <div className="mb-4">
                   <h2 className="text-2xl font-display font-extrabold text-[var(--text-charcoal)]">{faq.question}</h2>
                </div>
                {faq.lists && <div className="mb-5 grid gap-6 lg:grid-cols-3">{faq.lists.map((list) => (
                  <div key={list.title} className="text-lg leading-relaxed text-[var(--text-light)]">
                    <h3 className="font-sans text-lg font-bold text-[var(--text-charcoal)]">{list.title}</h3>
                    <ul className="mt-1 list-disc space-y-1 pl-6 marker:text-[var(--primary-orange)]">
                      {list.items.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                ))}</div>}
                <p className="text-[var(--text-light)] text-lg leading-relaxed">
                  {faq.answer}
                </p>
                {faq.link && <Link to={faq.link.to} className="mt-3 inline-flex min-h-11 items-center text-lg font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">{faq.link.label}</Link>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Still Have Questions CTA */}
      <section className="py-24 bg-white rounded-t-[4rem]">
        <div className="max-w-4xl mx-auto px-4 text-center">
            <h2 className="text-4xl md:text-5xl font-rammetto text-[var(--primary-orange)] mb-6">Still Have Questions?</h2>
            <p className="text-xl text-[var(--text-light)] mb-10 max-w-2xl mx-auto">
              Send us an email and we will get back to you as soon as we can.
            </p>
            <a 
              href="mailto:contact@ignitefindyourfire.org" 
              className="inline-block bg-[var(--primary-orange)] text-white px-10 py-5 rounded-full hover:scale-105 transition-transform shadow-button-depth font-sans font-bold text-button"
            >
              Email Us
            </a>
        </div>
      </section>
    </div>
  );
};

export default FAQ;
