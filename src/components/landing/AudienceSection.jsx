import { useNavigate } from 'react-router-dom';
import { ArrowRight, Scissors, ShoppingBasket, Store } from 'lucide-react';
import Button from '../common/Button';
import BusinessPhoto from '../common/BusinessPhoto';
import RevealOnScroll from '../common/RevealOnScroll';
import { useData } from '../../context/DataContext';
import { config } from '../../config';

const ARCHETYPES = [
  { id: 'market', kind: 'Market traders', title: 'A day at the market', body: 'Capture sales, stock, transport and customer tabs as they happen.', photo: 'market', Icon: ShoppingBasket },
  { id: 'retail', kind: 'Retail shops', title: 'A neighborhood shop', body: 'Bring supplier costs, sales and business summaries into one view.', photo: 'retail', Icon: Store },
  { id: 'service', kind: 'Service businesses', title: 'A service business', body: 'Track daily work, operating costs and the money still owed to you.', photo: 'retail', Icon: Scissors },
];

export default function AudienceSection() {
  const { businesses, setBusinessId } = useData();
  const navigate = useNavigate();
  const demosAvailable = config.useMockData && businesses.length > 0;
  const cards = demosAvailable
    ? businesses.map((business) => ({ id: business.id, kind: business.kind, title: business.name, body: business.summary, photo: /market|trader/i.test(`${business.kind} ${business.name}`) ? 'market' : 'retail', Icon: /market|trader/i.test(`${business.kind} ${business.name}`) ? ShoppingBasket : Store, business }))
    : ARCHETYPES;

  function openCard(card) {
    if (demosAvailable) {
      setBusinessId(card.business.id);
      navigate('/app/dashboard');
      return;
    }
    navigate('/auth?mode=signup');
  }

  return (
    <section id="built-for" className="scroll-mt-28 border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">MADE FOR EVERYDAY BUSINESS</p><h2 className="mt-2 max-w-xl text-2xl font-bold tracking-tight sm:text-3xl">Start with the way your business works</h2><p className="mt-3 max-w-xl text-sm leading-6 text-ink-muted">Set up the records around your business, from a market stall to a growing shop or service.</p></div>
          {!demosAvailable && <Button to="/auth?mode=signup" size="sm" icon={ArrowRight}>Build my workspace</Button>}
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {cards.map((card, index) => (
            <RevealOnScroll key={card.id} delay={index * 90}>
              <article className="group overflow-hidden rounded-xl border border-line bg-white shadow-card transition-shadow hover:shadow-pop">
                <BusinessPhoto type={card.photo} className="aspect-[1.8] w-full" alt={`${card.kind} in an everyday small-business setting`}>
                  <span className="absolute bottom-3 left-3 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-ink backdrop-blur">{card.kind}</span>
                </BusinessPhoto>
                <div className="flex min-h-44 flex-col p-5">
                  <div className="flex items-center gap-2 text-brand"><card.Icon size={17} /><span className="text-[11px] font-bold uppercase tracking-[.12em]">ZedBiz Lens</span></div>
                  <h3 className="mt-2 text-base font-bold">{card.title}</h3>
                  <p className="mt-1 flex-1 text-sm leading-5 text-ink-muted">{card.body}</p>
                  <Button variant="secondary" size="sm" icon={ArrowRight} className="mt-4 self-start" onClick={() => openCard(card)}>{demosAvailable ? 'Explore this demo' : 'Create my workspace'}</Button>
                </div>
              </article>
            </RevealOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}

