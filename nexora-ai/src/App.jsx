
import { motion } from "framer-motion";
import CompareSection from "./compare/CompareSection";
import {
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Activity,
  Zap,
  ShoppingBag,
} from "lucide-react";

export default function App() {
  return (
    <main className="min-h-screen bg-[#030509] text-white overflow-hidden">

      {/* NAVIGATION */}
      <nav className="relative z-30 flex items-center justify-between px-6 md:px-16 py-7 border-b border-white/10">

        <a href="#" className="text-2xl font-extrabold tracking-tight">
          NEXORA<span className="text-[#D7FF38]">.</span>
          <span className="text-xs text-gray-400 ml-1">AI</span>
        </a>

        <div className="hidden md:flex items-center gap-12 text-[11px] tracking-[0.25em] text-gray-400">
          <a href="#" className="hover:text-[#D7FF38] transition">HOME</a>
          <a href="#intelligence" className="hover:text-[#D7FF38] transition">INTELLIGENCE</a>
          <a href="#search" className="hover:text-[#D7FF38] transition">COMPARE</a>
          <a href="#about" className="hover:text-[#D7FF38] transition">ABOUT</a>
        </div>

        <a
          href="#search"
          className="bg-[#D7FF38] text-[#030509] rounded-full px-6 py-3 text-xs font-extrabold hover:scale-105 transition flex items-center gap-2"
        >
          GET STARTED <ArrowUpRight size={15}/>
        </a>

      </nav>

      {/* HERO SECTION */}
      <section className="relative min-h-[780px] flex items-center px-6 md:px-16">

        {/* ELECTRIC BLUE BACKGROUND LIGHT */}
        <div className="absolute right-[-100px] top-[-50px] w-[650px] h-[650px] rounded-full bg-[#155EEF]/30 blur-[150px]"/>

        <div className="absolute right-[20%] bottom-0 w-[350px] h-[350px] rounded-full bg-[#155EEF]/20 blur-[120px]"/>

        {/* HERO CONTENT */}
        <div className="relative z-10 max-w-3xl py-24">

          <div className="flex items-center gap-3 mb-12">
            <span className="w-2 h-2 bg-[#D7FF38] rounded-full animate-pulse"/>
            <p className="text-[10px] md:text-xs tracking-[0.35em] text-gray-400 uppercase">
              THE FUTURE OF SMART SHOPPING
            </p>
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1 }}
            className="text-7xl md:text-[105px] leading-[0.95] tracking-tight font-medium"
          >
            Find the

            <br/>

            <span className="font-serif italic text-[#D7FF38]">
              smartest
            </span>

            <br/>

            <span className="text-white">
              deal.
            </span>
          </motion.h1>

          <p className="mt-10 text-gray-400 max-w-lg text-sm md:text-base leading-8">
            Four stores. Every bank offer.
            One intelligence that investigates every offer,
            uncovers hidden bank deals and finds the smartest
            way to shop.
          </p>

          {/* HERO BUTTONS */}
          <div className="flex flex-wrap gap-4 mt-10">

            <a
              href="#search"
              className="flex items-center gap-4 bg-[#D7FF38] text-[#030509] px-8 py-4 rounded-full text-xs font-extrabold hover:scale-105 transition shadow-[0_0_35px_rgba(215,255,56,0.2)]"
            >
              EXPLORE NEXORA
              <ArrowUpRight size={18}/>
            </a>

            <a
              href="#intelligence"
              className="flex items-center gap-3 border border-white/20 rounded-full px-8 py-4 text-xs tracking-widest hover:border-[#155EEF] transition"
            >
              DISCOVER AI
              <Zap size={15} className="text-[#155EEF]"/>
            </a>

          </div>

          {/* FEATURES */}
          <div className="flex flex-wrap gap-9 mt-20">

            <div>
              <Sparkles size={20} className="text-[#D7FF38] mb-3"/>
              <p className="text-[10px] tracking-widest text-gray-400">
                AI POWERED
              </p>
            </div>

            <div>
              <ShieldCheck size={20} className="text-[#155EEF] mb-3"/>
              <p className="text-[10px] tracking-widest text-gray-400">
                DEAL INTELLIGENCE
              </p>
            </div>

            <div>
              <Activity size={20} className="text-[#D7FF38] mb-3"/>
              <p className="text-[10px] tracking-widest text-gray-400">
                SMART ANALYSIS
              </p>
            </div>

          </div>

        </div>

        {/* FLOATING GADGET VISUAL */}
        <motion.div
          animate={{
            y: [-15, 15, -15],
            rotate: [-2, 2, -2]
          }}
          transition={{
            duration: 7,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute right-[7%] top-1/2 -translate-y-1/2 hidden lg:flex items-center justify-center"
        >

          {/* BLUE GLOW */}
          <div className="absolute w-[500px] h-[500px] rounded-full bg-[#155EEF]/20 blur-[100px]"/>

          {/* PHONE */}
          <div className="relative w-[330px] h-[480px] rounded-[45px] border border-[#155EEF]/60 bg-gradient-to-br from-[#155EEF]/50 via-[#07152E] to-[#030509] p-4 shadow-[0_0_100px_rgba(21,94,239,0.45)]">

            <div className="h-full rounded-[34px] border border-white/10 bg-gradient-to-br from-[#102F70] via-[#071326] to-[#030509] p-8 flex flex-col justify-between">

              <div className="flex justify-between items-center">
                <p className="text-[10px] tracking-[0.2em] text-blue-200">
                  NEXORA AI
                </p>
                <Sparkles size={18} className="text-[#D7FF38]"/>
              </div>

              <div>

                <div className="relative flex items-center justify-center w-28 h-28 rounded-full border border-[#155EEF] bg-[#155EEF]/20 shadow-[0_0_60px_rgba(21,94,239,0.4)]">
                  <ShoppingBag size={48} className="text-[#D7FF38]"/>
                </div>

                <h2 className="text-5xl font-serif italic mt-10">
                  Think
                  <br/>
                  <span className="text-[#D7FF38]">
                    smarter.
                  </span>
                </h2>

                <p className="text-xs text-gray-400 mt-5 leading-6">
                  Intelligence that finds
                  more than just prices.
                </p>

              </div>

              <div className="flex justify-between items-center">
                <span className="text-[9px] tracking-widest text-gray-400">
                  AI ENGINE ACTIVE
                </span>
                <span className="w-2 h-2 rounded-full bg-[#D7FF38] shadow-[0_0_15px_#D7FF38]"/>
              </div>

            </div>

          </div>

          {/* FLOATING STATUS CARD */}
          <motion.div
            animate={{ y: [5, -5, 5] }}
            transition={{ duration: 4, repeat: Infinity }}
            className="absolute -right-20 bottom-20 bg-[#090E1B]/90 backdrop-blur-xl border border-[#155EEF]/50 rounded-2xl p-5 shadow-[0_0_35px_rgba(21,94,239,0.2)]"
          >
            <p className="text-[9px] tracking-widest text-gray-400">
              INTELLIGENCE STATUS
            </p>

            <p className="text-lg font-bold text-[#D7FF38] mt-2">
              READY TO HUNT
            </p>
          </motion.div>

        </motion.div>

      </section>

      {/* STORE STRIP */}
      <section className="border-y border-white/10 px-6 md:px-16 py-8">
        <div className="flex flex-wrap justify-between items-center gap-6">

          <p className="text-[10px] tracking-[0.3em] text-gray-500">
            ONE INTELLIGENCE.
            <span className="text-[#D7FF38]"> FOUR STORES.</span>
          </p>

          <div className="flex flex-wrap gap-8 text-sm font-semibold text-gray-300">
            <span>amazon</span>
            <span>Flipkart</span>
            <span>Croma</span>
            <span>Reliance Digital</span>
          </div>

        </div>
      </section>

      {/* SEARCH / COMPARE SECTION — live data, see src/compare/ */}
      <CompareSection/>

      {/* INTELLIGENCE SECTION */}
      <section
        id="intelligence"
        className="px-6 md:px-16 py-24 bg-[#080D19] border-y border-[#155EEF]/20"
      >

        <p className="text-[#D7FF38] text-xs tracking-[0.3em] mb-6">
          BEYOND ORDINARY COMPARISON
        </p>

        <h2 className="text-4xl md:text-6xl max-w-3xl leading-tight">
          Not just cheaper.
          <br/>
          <span className="font-serif italic text-[#D7FF38]">
            Smarter decisions.
          </span>
        </h2>

        <div className="grid md:grid-cols-3 gap-6 mt-16">

          <div className="border border-white/10 rounded-2xl p-8 hover:border-[#D7FF38]/60 transition">
            <Sparkles className="text-[#D7FF38]" size={28}/>
            <h3 className="text-xl mt-7 font-semibold">
              AI Deal Hunter
            </h3>
            <p className="text-gray-400 text-sm mt-4 leading-7">
              Investigate multiple retailers and uncover
              offers beyond the displayed product price.
            </p>
          </div>

          <div className="border border-white/10 rounded-2xl p-8 hover:border-[#155EEF] transition">
            <Activity className="text-[#155EEF]" size={28}/>
            <h3 className="text-xl mt-7 font-semibold">
              Receipts on every price
            </h3>
            <p className="text-gray-400 text-sm mt-4 leading-7">
              Every number links back to the store page
              and the agent run that read it. No guesses.
            </p>
          </div>

          <div className="border border-white/10 rounded-2xl p-8 hover:border-[#D7FF38]/60 transition">
            <ShieldCheck className="text-[#D7FF38]" size={28}/>
            <h3 className="text-xl mt-7 font-semibold">
              Real Deal Score
            </h3>
            <p className="text-gray-400 text-sm mt-4 leading-7">
              Evaluate discounts, bank benefits and
              effective prices to make informed choices.
            </p>
          </div>

        </div>

      </section>

      {/* FOOTER */}
      <footer
        id="about"
        className="px-6 md:px-16 py-12 flex flex-wrap justify-between gap-5 text-xs text-gray-500"
      >
        <h2 className="text-xl font-extrabold text-white">
          NEXORA<span className="text-[#D7FF38]">.</span> AI
        </h2>

        <p>INTELLIGENCE. REFINED.</p>

        <p>© 2026 NEXORA AI</p>
      </footer>

    </main>
  );
}
