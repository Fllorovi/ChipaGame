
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
};

export async function GET() {
  try {
    const supabase = await createClient();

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

    // Получаем результаты команд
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

    // Получаем состояние только первого раунда
    const { data: gameState, error: stateError } = await supabase
      .from("game_state")
      .select("round1_state")
      .eq("id", 1)
      .single();

    if (stateError || !gameState) {
      console.error("Round 1 state error:", stateError);

      return NextResponse.json(
        { error: "Не удалось получить состояние первого раунда" },
        { status: 500 }
      );
    }

    const results = (data ?? []) as RatingResult[];

    const rating = results
      .map((team) => ({
        teamId: team.team_id,
        teamName: team.team_name,
        round1CorrectAnswers: team.round1_correct_answers,
        round1TotalQuestions: team.round1_total_questions,
        round2CorrectAnswers: team.round2_correct_answers,
        round2TotalQuestions: team.round2_total_questions,
      }))
      .sort(
        (a, b) =>
          b.round1CorrectAnswers - a.round1CorrectAnswers
      );

    let currentPlace = 0;
    let previousScore: number | null = null;

    const rankedTeams: RatingTeam[] = rating.map(
      (team, index) => {
        if (team.round1CorrectAnswers !== previousScore) {
          currentPlace = index + 1;
          previousScore = team.round1CorrectAnswers;
        }

        return {
          ...team,
          place: currentPlace,
        };
      }
    );

    return NextResponse.json({
      rating: rankedTeams,
      round1State: gameState.round1_state,
    });
  } catch (error) {
    console.error("Rating API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
