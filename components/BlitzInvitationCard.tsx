
"use client";

type BlitzInvitationCardProps = {
    onAccept: () => void;
    onClose?: () => void;
    teamName?: string;
};

export default function BlitzInvitationCard({
    onAccept,
    onClose,
    teamName,
}: BlitzInvitationCardProps) {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#00051f]/80 px-4 py-8 backdrop-blur-md">
            <div className="relative my-auto w-full max-w-[480px] animate-[blitzAppear_0.5s_ease-out]">
                <div className="absolute -inset-1 rounded-[30px] bg-gradient-to-br from-[#55A4FE]/50 via-blue-500/10 to-cyan-300/40 opacity-70 blur-xl" />

                <div className="relative overflow-hidden rounded-[26px] border border-[#55A4FE]/40 bg-gradient-to-b from-[#10265b] via-[#091943] to-[#000C3A] shadow-[0_0_60px_rgba(47,132,255,0.25)]">
                    {/* Декоративное свечение */}
                    <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-[80px]" />
                    <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-cyan-400/10 blur-[70px]" />

                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Закрыть приглашение"
                            className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xl text-blue-200 transition hover:bg-white/10 hover:text-white"
                        >
                            ×
                        </button>
                    )}

                    <div className="relative px-6 pb-8 pt-9 text-center sm:px-10 sm:pb-10 sm:pt-11">
                        {/* Значок блица */}
                        <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
                            <div className="absolute inset-0 rounded-full bg-[#55A4FE]/15 blur-xl" />
                            <div className="absolute inset-1 rounded-full border border-[#55A4FE]/30 shadow-[0_0_25px_rgba(85,164,254,0.2)]" />
                            <div className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full border border-[#75BBFF]/50 bg-gradient-to-br from-[#2469bd] to-[#102c68] shadow-[0_0_30px_rgba(85,164,254,0.35)]">
                                <svg
                                    viewBox="0 0 48 48"
                                    className="h-12 w-12 text-[#d9efff]"
                                    fill="currentColor"
                                    aria-hidden="true"
                                >
                                    <path d="M27.5 3 10 27h11l-1 18L38 19H26l1.5-16Z" />
                                </svg>
                            </div>
                        </div>

                        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#55A4FE]/30 bg-[#55A4FE]/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#83c3ff]">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#55c2ff]" />
                            Специальное приглашение
                        </div>

                        <h2 className="mb-3 text-3xl font-black leading-tight tracking-tight text-white sm:text-[36px]">
                            Вас вызывают
                            <br />
                            <span className="bg-gradient-to-r from-[#75bdff] via-[#c1e6ff] to-[#55a4fe] bg-clip-text text-transparent">
                                на блиц!
                            </span>
                        </h2>

                        {teamName && (
                            <p className="mb-3 text-sm font-semibold text-[#9bcfff]">
                                Команда «{teamName}»
                            </p>
                        )}

                        <p className="mx-auto mb-7 max-w-[340px] text-sm leading-6 text-[#b5cbed] sm:text-base">
                            Администратор приглашает вашу команду
                            принять участие в блиц-игре.
                        </p>

                        <div className="mb-7 rounded-2xl border border-[#55A4FE]/20 bg-[#55A4FE]/[0.07] px-5 py-5">
                            <div className="mb-2 text-2xl">⚡</div>
                            <p className="text-base font-extrabold text-white">
                                Проверьте свою скорость и знания!
                            </p>
                            <p className="mt-2 text-xs leading-5 text-[#8fb5df]">
                                Покажите, на что способна ваша команда.
                                Каждый ответ имеет значение!
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={onAccept}
                            className="group relative w-full overflow-hidden rounded-xl bg-gradient-to-r from-[#267de0] via-[#399cff] to-[#267de0] px-5 py-[18px] text-sm font-black uppercase tracking-[0.08em] text-white shadow-[0_6px_25px_rgba(40,137,255,0.3)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_35px_rgba(40,137,255,0.5)] active:translate-y-0"
                        >
                            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                            <span className="relative flex items-center justify-center gap-2">
                                ПРИНЯТЬ ВЫЗОВ И ИГРАТЬ
                                <span className="text-lg">→</span>
                            </span>
                        </button>

                        <p className="mt-5 text-[11px] leading-5 text-[#7296c2]">
                            Готовы принять вызов? Ваша команда может
                            проявить себя в блице!
                        </p>
                    </div>
                </div>
            </div>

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
