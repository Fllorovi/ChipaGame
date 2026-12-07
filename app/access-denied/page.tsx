
export default function AccessDeniedPage() {
  return (
    <main className="relative flex h-[100svh] min-h-[560px] items-center justify-center overflow-hidden bg-[#081630] px-4 py-5 text-white">

      {/* Мягкий фон */}
      <div className="pointer-events-none absolute -left-40 top-0 h-[500px] w-[500px] rounded-full bg-blue-600/20 blur-[150px]" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-[550px] w-[550px] rounded-full bg-cyan-500/10 blur-[150px]" />

      {/* Карточка результата */}
      <section className="relative w-full max-w-[680px] overflow-hidden rounded-[32px] border border-blue-200/15 bg-gradient-to-br from-[#192F56] via-[#142747] to-[#10213E] px-6 py-8 shadow-[0_30px_100px_rgba(0,0,0,0.4)] sm:px-12 sm:py-10">

        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-cyan-300/[0.07] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-blue-400/[0.08] blur-3xl" />

        <div className="relative z-10 text-center">

          {/* Бренд */}
          <div className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-cyan-200/20 bg-cyan-200/[0.07] px-5 py-2.5">
            <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_12px_#67e8f9]" />
            <span className="text-xs font-bold tracking-[0.22em] text-cyan-100">
              CHIPAGAME
            </span>
          </div>

          {/* Увеличенная грустная Чипа */}
          <div className="relative mx-auto mb-6 flex h-[110px] w-[110px] items-center justify-center overflow-visible rounded-[25px] border border-cyan-200/20 bg-gradient-to-br from-cyan-300/20 to-blue-400/10 shadow-[0_0_35px_rgba(103,232,249,0.08)]">
            <img
              src="/round1/11.png"
              alt="Грустная Чипа"
              className="h-[135px] w-[135px] object-contain drop-shadow-[0_8px_15px_rgba(0,0,0,0.35)]"
              draggable={false}
            />
          </div>

          <p className="mb-3 text-xs font-bold tracking-[0.24em] text-cyan-200/80">
            РЕЗУЛЬТАТ ВАШЕЙ КОМАНДЫ
          </p>

          <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Первый тур
            <span className="mt-1 block bg-gradient-to-r from-cyan-200 to-blue-300 bg-clip-text text-transparent">
              завершён
            </span>
          </h1>

          <div className="mx-auto my-6 h-1 w-12 rounded-full bg-amber-300/90" />

          {/* Сообщение */}
          <div className="rounded-[22px] border border-blue-200/10 bg-[#0B1C37]/45 px-5 py-6 sm:px-8">
            <p className="text-lg font-semibold leading-relaxed text-white sm:text-xl">
              Вашей команде не удалось пройти во второй тур :(
            </p>
            <p className="mt-3 text-sm leading-6 text-blue-100/65 sm:text-base">
              На этом участие в сегодняшней игре завершается.
            </p>
          </div>

          {/* Благодарность */}
          <div className="mt-7">
            <p className="text-base font-semibold text-cyan-100/90">
              Спасибо, что играли с нами!
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-blue-200/65">
              Мы ценим ваше участие, азарт и командный дух.
              До встречи в следующих играх ChipaGame!
            </p>
          </div>

          <div className="mt-7 flex items-center justify-center gap-2">
            <span className="h-1 w-7 rounded-full bg-blue-300/25" />
            <span className="h-1.5 w-7 rounded-full bg-cyan-300" />
            <span className="h-1 w-7 rounded-full bg-blue-300/25" />
          </div>

        </div>
      </section>
    </main>
  );
}
