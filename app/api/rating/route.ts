
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type RatingResult = {
    team_id: string;
    team_name: string;
    round1_correct_answers: number;
    round1_total_questions: number;
    round2_correct_answers: number;
    round2_total_questions: number;
};

type BlitzResult = {
    team_id: string;
    score: number;
    elapsed_seconds: number;
    completed_at: string | null;
};

type RatingTeam = {
    teamId: string;
    teamName: string;
    round1CorrectAnswers: number;
    round1TotalQuestions: number;
    round2CorrectAnswers: number;
    round2TotalQuestions: number;
    place: number;
    round2Place: number;
};

type RatingTeamWithBlitz = RatingTeam & {
    blitzScore: number | null;
    blitzElapsedSeconds: number | null;
    blitzCompleted: boolean;
};

export async function GET() {
    try {
        const supabase = await createClient();

        // Проверяем авторизацию.
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json(
                { error: "Необходима авторизация" },
                { status: 401 }
            );
        }

        // Получаем состояние игры.
        const { data: gameState, error: stateError } = await supabase
            .from("game_state")
            .select(
                "round1_state, round2_state, round2_selection_completed"
            )
            .eq("id", 1)
            .single();

        if (stateError || !gameState) {
            console.error("Game state error:", stateError);

            return NextResponse.json(
                { error: "Не удалось получить состояние игры" },
                { status: 500 }
            );
        }

        // Получаем текущую команду пользователя.
        const { data: currentTeam, error: teamError } = await supabase
            .from("teams")
            .select(
                "id, name, access_status, is_disqualified, blitz_approved, is_present"
            )
            .eq("id", user.id)
            .maybeSingle();

        if (teamError) {
            console.error("Current team loading error:", teamError);

            return NextResponse.json(
                { error: "Не удалось проверить статус команды" },
                { status: 500 }
            );
        }

        // Получаем только присутствующие и не дисквалифицированные команды.
        const { data: eligibleTeams, error: eligibleError } =
            await supabase
                .from("teams")
                .select("id, access_status")
                .eq("is_present", true)
                .eq("is_disqualified", false);

        if (eligibleError || !eligibleTeams) {
            console.error(
                "Eligible teams loading error:",
                eligibleError
            );

            return NextResponse.json(
                { error: "Не удалось получить список участников" },
                { status: 500 }
            );
        }

        // Получаем ID администраторов.
        const { data: adminProfiles, error: adminError } =
            await supabase
                .from("profiles")
                .select("id")
                .eq("role", "admin");

        if (adminError || !adminProfiles) {
            console.error("Admin profiles loading error:", adminError);

            return NextResponse.json(
                { error: "Не удалось проверить список администраторов" },
                { status: 500 }
            );
        }

        const adminIds = new Set(
            adminProfiles.map((profile) => profile.id)
        );

        // Формируем список команд, которым разрешено отображаться.
        let allowedTeamIds = new Set(
            eligibleTeams
                .filter((team) => !adminIds.has(team.id))
                .map((team) => team.id)
        );

        // После завершения отбора оставляем только допущенные команды.
        if (gameState.round2_selection_completed === true) {
            allowedTeamIds = new Set(
                eligibleTeams
                    .filter(
                        (team) =>
                            team.access_status === "approved" &&
                            !adminIds.has(team.id)
                    )
                    .map((team) => team.id)
            );
        }

        // Проверяем, завершила ли текущая команда блиц.
        let currentTeamBlitzCompleted = false;

        if (
            currentTeam &&
            currentTeam.is_present === true &&
            currentTeam.is_disqualified === false &&
            !adminIds.has(user.id) &&
            gameState.round2_selection_completed === true
        ) {
            const { data: ownBlitzResult, error: ownBlitzError } =
                await supabase
                    .from("blitz_results")
                    .select("completed_at")
                    .eq("team_id", user.id)
                    .maybeSingle();

            if (ownBlitzError) {
                console.error(
                    "Current team blitz result error:",
                    ownBlitzError
                );

                return NextResponse.json(
                    {
                        error: "Не удалось проверить результат блица команды",
                    },
                    { status: 500 }
                );
            }

            currentTeamBlitzCompleted = Boolean(
                ownBlitzResult?.completed_at
            );
        }

        const canShowBlitzInvitation = Boolean(
            gameState.round2_selection_completed === true &&
            currentTeam &&
            currentTeam.is_present === true &&
            currentTeam.is_disqualified === false &&
            !adminIds.has(user.id) &&
            currentTeam.access_status === "approved" &&
            currentTeam.blitz_approved === true &&
            !currentTeamBlitzCompleted
        );

        // Получаем результаты команд.
        const { data, error } = await supabase.rpc(
            "get_public_rating"
        );

        if (error) {
            console.error("Rating error:", error);

            return NextResponse.json(
                { error: "Не удалось получить рейтинг" },
                { status: 500 }
            );
        }

        // Сразу исключаем отсутствующие, дисквалифицированные
        // команды и профили администраторов.
        // Фильтрация выполняется ДО расчёта мест.
        const results = ((data ?? []) as RatingResult[]).filter(
            (team) => allowedTeamIds.has(team.team_id)
        );

        // Преобразуем результаты в формат клиентской страницы.
        const rating = results.map((team) => ({
            teamId: team.team_id,
            teamName: team.team_name,
            round1CorrectAnswers: team.round1_correct_answers,
            round1TotalQuestions: team.round1_total_questions,
            round2CorrectAnswers: team.round2_correct_answers,
            round2TotalQuestions: team.round2_total_questions,
        }));

        // Сортируем команды первого тура.
        const round1Sorted = [...rating].sort(
            (a, b) =>
                b.round1CorrectAnswers - a.round1CorrectAnswers
        );

        // Рассчитываем места первого тура.
        const round1Places = new Map<string, number>();

        let currentPlace = 0;
        let previousScore: number | null = null;

        round1Sorted.forEach((team, index) => {
            if (team.round1CorrectAnswers !== previousScore) {
                currentPlace = index + 1;
                previousScore = team.round1CorrectAnswers;
            }

            round1Places.set(team.teamId, currentPlace);
        });

        // Загружаем результаты блица только после завершения отбора.
        let blitzResults: BlitzResult[] = [];

        if (gameState.round2_selection_completed === true) {
            const { data: blitzData, error: blitzError } =
                await supabase
                    .from("blitz_results")
                    .select(
                        "team_id, score, elapsed_seconds, completed_at"
                    );

            if (blitzError) {
                console.error(
                    "Blitz results loading error:",
                    blitzError
                );

                return NextResponse.json(
                    { error: "Не удалось получить результаты блица" },
                    { status: 500 }
                );
            }

            blitzResults = (blitzData ?? []) as BlitzResult[];
        }

        const blitzByTeam = new Map(
            blitzResults.map((result) => [
                result.team_id,
                result,
            ])
        );

        // Добавляем результаты блица к командам.
        const teamsWithBlitz: RatingTeamWithBlitz[] = rating.map(
            (team) => {
                const blitz = blitzByTeam.get(team.teamId);

                return {
                    ...team,
                    place: round1Places.get(team.teamId) ?? 0,
                    round2Place: 0,
                    blitzScore:
                        blitz?.completed_at
                            ? blitz.score
                            : null,
                    blitzElapsedSeconds:
                        blitz?.completed_at
                            ? blitz.elapsed_seconds
                            : null,
                    blitzCompleted: Boolean(blitz?.completed_at),
                };
            }
        );

        // Группируем команды по результатам второго тура.
        const round2Groups = new Map<
            number,
            RatingTeamWithBlitz[]
        >();

        teamsWithBlitz.forEach((team) => {
            const group =
                round2Groups.get(team.round2CorrectAnswers) ?? [];

            group.push(team);

            round2Groups.set(
                team.round2CorrectAnswers,
                group
            );
        });

        // Сортируем группы по результатам второго тура.
        const sortedScores = [...round2Groups.keys()].sort(
            (a, b) => b - a
        );

        const round2Places = new Map<string, number>();

        let position = 1;

        for (const score of sortedScores) {
            const group = round2Groups.get(score) ?? [];

            // Если в группе только одна команда,
            // блиц для определения места не требуется.
            if (group.length === 1) {
                round2Places.set(
                    group[0].teamId,
                    position
                );

                position += 1;
                continue;
            }

            // Проверяем, завершили ли все команды группы блиц.
            const allBlitzCompleted = group.every(
                (team) => team.blitzCompleted
            );

            // Пока не все завершили блиц,
            // сохраняем одинаковое место для всей группы.
            if (!allBlitzCompleted) {
                group.forEach((team) => {
                    round2Places.set(team.teamId, position);
                });

                position += group.length;
                continue;
            }

            // Все команды завершили блиц.
            // Сортируем по баллам блица, затем по времени.
            const sortedGroup = [...group].sort((a, b) => {
                const scoreDifference =
                    (b.blitzScore ?? 0) -
                    (a.blitzScore ?? 0);

                if (scoreDifference !== 0) {
                    return scoreDifference;
                }

                return (
                    (a.blitzElapsedSeconds ?? 0) -
                    (b.blitzElapsedSeconds ?? 0)
                );
            });

            // Рассчитываем места с учётом равенства
            // результатов и времени блица.
            let groupPlace = position;
            let previousBlitzScore: number | null = null;
            let previousBlitzTime: number | null = null;

            sortedGroup.forEach((team, index) => {
                const currentBlitzScore = team.blitzScore ?? 0;
                const currentBlitzTime =
                    team.blitzElapsedSeconds ?? 0;

                if (
                    currentBlitzScore !== previousBlitzScore ||
                    currentBlitzTime !== previousBlitzTime
                ) {
                    groupPlace = position + index;
                    previousBlitzScore = currentBlitzScore;
                    previousBlitzTime = currentBlitzTime;
                }

                round2Places.set(
                    team.teamId,
                    groupPlace
                );
            });

            position += group.length;
        }

        // Формируем итоговый рейтинг.
        const rankedTeams: RatingTeam[] = teamsWithBlitz.map(
            (team) => ({
                teamId: team.teamId,
                teamName: team.teamName,
                round1CorrectAnswers: team.round1CorrectAnswers,
                round1TotalQuestions: team.round1TotalQuestions,
                round2CorrectAnswers: team.round2CorrectAnswers,
                round2TotalQuestions: team.round2TotalQuestions,
                place: team.place,
                round2Place:
                    round2Places.get(team.teamId) ?? 0,
            })
        );

        // Таблица остаётся отсортированной по первому туру.
        rankedTeams.sort(
            (a, b) =>
                a.place - b.place ||
                a.teamName.localeCompare(b.teamName, "ru")
        );

        return NextResponse.json({
            rating: rankedTeams,
            round1State: gameState.round1_state,
            round2State: gameState.round2_state,
            blitzInvitation: {
                show: canShowBlitzInvitation,
                teamName: currentTeam?.name ?? null,
            },
        });
    } catch (error) {
        console.error("Rating API error:", error);

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 }
        );
    }
}
