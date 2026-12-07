
"use client";

type BlitzInvitationCardProps = {
    onAccept: () => void;
    teamName?: string;
};

export default function BlitzInvitationCard({
    onAccept,
    teamName,
}: BlitzInvitationCardProps) {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#00051f]/80 px-3 py-3 backdrop-blur-md sm:px-5 sm:py-4">
            <div className="relative w-full max-w-[480px] max-h-full animate-[blitzAppear_0.5s_ease-out]">
                {/* Внешнее свечение */}
                <div className="absolute -inset-1 rounded-[30px] bg-gradient-to-br from-[#55A4FE]/50 via-blue-500/10 to-cyan-300/40 opacity-70 blur-xl" />

                {/* Основная карточка */}
                <div className="relative overflow-hidden rounded-[26px] border border-[#55A4FE]/40 bg-gradient-to-b from-[#10265b] via-[#091943] to-[#000C3A] shadow-[0_0_60px_rgba(47,132,255,0.25)]">

                    {/* Декоративное свечение */}
                    <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-[80px]" />
                    <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-cyan-400/10 blur-[70px]" />

                    <div className="relative px-5 pb-5 pt-6 text-center sm:px-10 sm:pb-8 sm:pt-9 [@media(max-height:750px)]:px-6 [@media(max-height:750px)]:pb-4 [@media(max-height:750px)]:pt-5">

                        {/* Значок блица */}
                        <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center sm:mb-6 sm:h-24 sm:w-24 [@media(max-height:750px)]:mb-3 [@media(max-height:750px)]:h-16 [@media(max-height:750px)]:w-16">
                            <div className="absolute inset-0 rounded-full bg-[#55A4FE]/15 blur-xl" />
                            <div className="absolute inset-1 rounded-full border border-[#55A4FE]/30 shadow-[0_0_25px_rgba(85,164,254,0.2)]" />

                            <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-[#75BBFF]/50 bg-gradient-to-br from-[#2469bd] to-[#102c68] shadow-[0_0_30px_rgba(85,164,254,0.35)] sm:h-[76px] sm:w-[76px] [@media(max-height:750px)]:h-12 [@media(max-height:750px)]:w-12">
                                <svg
                                    viewBox="0 0 48 48"
                                    className="h-10 w-10 text-[#d9efff] sm:h-12 sm:w-12 [@media(max-height:750px)]:h-8 [@media(max-height:750px)]:w-8"
                                    fill="currentColor"
                                    aria-hidden="true"
                                >
                                    <path d="M27.5 3 10 27h11l-1 18L38 19H26l1.5-16Z" />
                                </svg>
                            </div>
                        </div>

                        {/* Заголовок приглашения */}
                        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#55A4FE]/30 bg-[#55A4FE]/10 px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#83c3ff] sm:text-[11px]">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#55c2ff]" />
                            Специальное приглашение
                        </div>

                        <h2 className="mb-2 text-2xl font-black leading-tight tracking-tight text-white sm:mb-3 sm:text-[36px] [@media(max-height:750px)]:text-[28px]">
                            Вас вызывают
                            <br />
                            <span className="bg-gradient-to-r from-[#75bdff] via-[#c1e6ff] to-[#55a4fe] bg-clip-text text-transparent">
                                на блиц!
                            </span>
                        </h2>

                        {teamName && (
                            <p className="mb-2 text-sm font-semibold text-[#9bcfff] sm:mb-3">
                                Команда «{teamName}»
                            </p>
                        )}

                        <p className="mx-auto mb-4 max-w-[340px] text-xs leading-5 text-[#b5cbed] sm:mb-6 sm:text-base sm:leading-6">
                            Администратор приглашает вашу команду
                            принять участие в блиц-игре.
                        </p>

                        {/* Информационный блок */}
                        <div className="mb-4 rounded-2xl border border-[#55A4FE]/20 bg-[#55A4FE]/[0.07] px-4 py-3 sm:mb-6 sm:px-5 sm:py-5 [@media(max-height:750px)]:py-3">
                            <div className="mb-1 text-xl sm:mb-2 sm:text-2xl">
                                ⚡
                            </div>

                            <p className="text-sm font-extrabold text-white sm:text-base">
                                Проверьте свою скорость и знания!
                            </p>

                            <p className="mt-1 text-[11px] leading-5 text-[#8fb5df] sm:mt-2 sm:text-xs">
                                Покажите, на что способна ваша команда.
                                Каждый ответ имеет значение!
                            </p>
                        </div>

                        {/* Кнопка принятия вызова */}
                        <button
                            type="button"
                            onClick={onAccept}
                            className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-[#267de0] via-[#399cff] to-[#267de0] px-4 py-3.5 text-xs font-black uppercase tracking-[0.06em] text-white shadow-[0_6px_25px_rgba(40,137,255,0.3)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_35px_rgba(40,137,255,0.5)] active:translate-y-0 sm:px-5 sm:py-[18px] sm:text-sm sm:tracking-[0.08em]"
                        >
                            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />

                            <span className="relative flex items-center justify-center gap-2">
                                ПРИНЯТЬ ВЫЗОВ И ИГРАТЬ
                                <span className="text-lg">→</span>
                            </span>
                        </button>

                        <p className="mt-3 text-[10px] leading-4 text-[#7296c2] sm:mt-5 sm:text-[11px] sm:leading-5">
                            Готовы принять вызов? Ваша команда может
                            проявить себя в блице!
                        </p>
                    </div>
                </div>
            </div>

            {/* Анимация появления */}
            <style jsx>{`
                @keyframes blitzAppear {
                    from {
                        opacity: 0;
                        transform: translateY(18px) scale(0.96);
                    }

                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }
            `}</style>
        </div>
    );
}
