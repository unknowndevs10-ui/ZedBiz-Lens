import { ArrowRight, Check, ShieldCheck, Sparkles } from 'lucide-react';
import Button from '../common/Button';
import BusinessPhoto from '../common/BusinessPhoto';

const POINTS = ['Sales and costs in one clear record', 'You approve every draft', 'Built around Zambian businesses'];

export default function Hero() {
  return (
    <section className="overflow-hidden border-b border-line bg-surface">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[.9fr_1.1fr] lg:gap-12 lg:py-20">
        <div className="relative z-10">
          <p className="eyebrow">BUSINESS CLARITY, MADE PRACTICAL</p>
          <h1 className="mt-3 max-w-xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">Your business has a story in its numbers.</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-ink-muted sm:text-lg">
            ZedBiz turns everyday sales, costs and voice notes into organized records, helpful signals and clearer next steps.
          </p>
          <ul className="mt-6 grid gap-2.5">
            {POINTS.map((text) => <li key={text} className="flex items-center gap-2.5 text-sm font-semibold"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand"><Check size={13} strokeWidth={3} /></span>{text}</li>)}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button to="/auth?mode=signup" size="lg" icon={ArrowRight}>Create your workspace</Button>
            <Button to="/auth" variant="secondary" size="lg">Sign in</Button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-ink-muted"><ShieldCheck size={15} className="text-brand" />Private by account. Your review before any record counts.</p>
        </div>

        <div className="relative mx-auto h-[350px] w-full max-w-[590px] sm:h-[430px]" aria-label="Business photography and a preview of ZedBiz features">
          <BusinessPhoto type="market" loading="eager" className="photo-float absolute left-[7%] top-[2%] h-[74%] w-[66%] rounded-[1.6rem] shadow-[0_24px_65px_rgba(22,59,55,.16)]" />
          <BusinessPhoto type="retail" className="photo-float photo-float-late absolute bottom-[1%] right-[1%] h-[48%] w-[48%] rounded-[1.35rem] border-[5px] border-surface shadow-[0_22px_56px_rgba(22,59,55,.18)]" />

          <div className="photo-float-slow absolute right-[2%] top-[9%] z-10 flex max-w-[205px] items-center gap-2.5 rounded-xl border border-white/80 bg-white/95 px-3 py-2.5 shadow-card backdrop-blur sm:right-[5%]">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand"><Sparkles size={18} /></span>
            <span><strong className="block text-xs">Business-aware AI</strong><small className="text-[10px] text-ink-muted">Helpful signals, with reasons</small></span>
          </div>

          <div className="photo-float absolute bottom-[14%] left-0 z-10 flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-2.5 shadow-pop sm:left-[2%]">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#E6F2ED] text-[#24745B]"><Check size={15} strokeWidth={3} /></span>
            <span><strong className="block text-xs">You stay in control</strong><small className="text-[10px] text-ink-muted">Review before totals change</small></span>
          </div>
          <p className="absolute bottom-0 right-2 text-[10px] font-medium text-ink-muted">Representative small-business photography</p>
        </div>
      </div>
    </section>
  );
}

