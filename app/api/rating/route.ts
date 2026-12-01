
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
  const supabase = await createClient();

  // Проверяем авторизацию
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

  // Получаем результаты обоих туров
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

  const results = (data ?? []) as RatingResult[];

  // Преобразуем данные для страницы рейтинга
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

  // Определяем места по результатам первого тура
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
  });
}
