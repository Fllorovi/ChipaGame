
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

        // Получаем состояние игры и флаг завершения отбора.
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

        let results = (data ?? []) as RatingResult[];

        // После завершения ручного отбора оставляем
        // только допущенные и не дисквалифицированные команды.
        if (gameState.round2_selection_completed === true) {
            const { data: eligibleTeams, error: eligibleError } =
                await supabase
                    .from("teams")
                    .select("id")
                    .eq("access_status", "approved")
                    .eq("is_disqualified", false);

            // Если проверить допуск не удалось,
            // не показываем рейтинг без фильтрации.
            if (eligibleError || !eligibleTeams) {
                console.error(
                    "Eligible teams loading error:",
                    eligibleError
                );

                return NextResponse.json(
                    { error: "Не удалось проверить список участников второго тура" },
                    { status: 500 }
                );
            }

            const eligibleIds = new Set(
                eligibleTeams.map((team) => team.id)
            );

            results = results.filter((team) =>
                eligibleIds.has(team.team_id)
            );
        }

        // Преобразуем результаты в формат клиентской страницы.
        const rating = results.map((team) => ({
            teamId: team.team_id,
            teamName: team.team_name,
            round1CorrectAnswers: team.round1_correct_answers,
            round1TotalQuestions: team.round1_total_questions,
            round2CorrectAnswers: team.round2_correct_answers,
            round2TotalQuestions: team.round2_total_questions,
        }));

        // Сортируем команды исключительно по результатам первого тура.
        const round1Sorted = [...rating].sort(
            (a, b) =>
                b.round1CorrectAnswers - a.round1CorrectAnswers
        );

        // Сортируем команды исключительно по результатам второго тура.
        const round2Sorted = [...rating].sort(
            (a, b) =>
                b.round2CorrectAnswers - a.round2CorrectAnswers
        );

        // Создаём отдельные таблицы мест для каждого тура.
        const round1Places = new Map<string, number>();
        const round2Places = new Map<string, number>();

        let currentPlace = 0;
        let previousScore: number | null = null;

        // Пересчитываем места первого тура среди оставшихся команд.
        round1Sorted.forEach((team, index) => {
            if (team.round1CorrectAnswers !== previousScore) {
                currentPlace = index + 1;
                previousScore = team.round1CorrectAnswers;
            }

            round1Places.set(team.teamId, currentPlace);
        });

        currentPlace = 0;
        previousScore = null;

        // Пересчитываем места второго тура независимо от первого.
        round2Sorted.forEach((team, index) => {
            if (team.round2CorrectAnswers !== previousScore) {
                currentPlace = index + 1;
                previousScore = team.round2CorrectAnswers;
            }

            round2Places.set(team.teamId, currentPlace);
        });

        // Добавляем оба рассчитанных места к каждой команде.
        const rankedTeams: RatingTeam[] = rating.map((team) => ({
            ...team,
            place: round1Places.get(team.teamId) ?? 0,
            round2Place: round2Places.get(team.teamId) ?? 0,
        }));

        // Таблица остаётся отсортированной по первому туру.
        rankedTeams.sort((a, b) => a.place - b.place);

        return NextResponse.json({
            rating: rankedTeams,
            round1State: gameState.round1_state,
            round2State: gameState.round2_state,
        });
    } catch (error) {
        console.error("Rating API error:", error);

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 }
        );
    }
}
