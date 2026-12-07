
"use client";

interface QualificationModalProps {
  onClose: () => void;
}

export default function QualificationModal({
  onClose,
}: QualificationModalProps) {
  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#020817]/80 px-4 py-6 backdrop-blur-md"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="qualification-title"
        className="relative w-full max-w-lg overflow-hidden rounded-[30px] border border-[#55A4FE]/25 bg-gradient-to-br from-[#142D55] via-[#102544] to-[#0B1B36] px-6 py-9 text-center shadow-[0_30px_100px_rgba(0,0,0,0.55)] sm:px-10 sm:py-11"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cyan-300/10 blur-[80px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-blue-400/10 blur-[80px]"
        />

        <div className="relative z-10">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-[26px] border border-cyan-200/20 bg-cyan-200/10 shadow-[0_0_40px_rgba(103,232,249,0.12)]">
            <svg
              width="38"
              height="38"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#A5F3FC"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3l2.4 5.2 5.6.7-4.1 3.9 1 5.6-4.9-2.7-4.9 2.7 1-5.6L4 8.9l5.6-.7L12 3z" />
            </svg>
          </div>

          <div className="mb-4 inline-flex rounded-full border border-cyan-200/20 bg-cyan-200/[0.07] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-100">
            ChipaGame · Итоги отбора
          </div>

          <h2
            id="qualification-title"
            className="text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl"
          >
            Поздравляем!
          </h2>

          <p className="mt-3 text-xl font-extrabold text-cyan-200 sm:text-2xl">
            Вы прошли во второй тур!
          </p>

          <p className="mx-auto mt-5 max-w-sm text-sm leading-6 text-blue-100/70 sm:text-base">
            Ваша команда успешно прошла отбор. Впереди следующий этап игры!
          </p>

          <button
            type="button"
            onClick={onClose}
            className="mt-8 w-full rounded-xl border border-cyan-200/25 bg-gradient-to-r from-[#1686E8] to-[#2867D8] px-6 py-4 text-sm font-bold text-white shadow-[0_8px_30px_rgba(22,134,232,0.25)] transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-cyan-200/70 focus:ring-offset-2 focus:ring-offset-[#102544]"
          >
            Перейти в лобби
          </button>
        </div>
      </section>
    </div>
  );
}
