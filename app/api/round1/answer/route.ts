
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Необходимо авторизоваться" },
        { status: 401 }
      );
    }

    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("round1_finished_at")
      .eq("id", user.id)
      .maybeSingle();

    if (teamError) {
      console.error("Team state error:", teamError);
      return NextResponse.json(
        { error: "Не удалось проверить состояние команды" },
        { status: 500 }
      );
    }

    if (!team) {
      return NextResponse.json(
        { error: "Команда не найдена" },
        { status: 403 }
      );
    }

    if (team.round1_finished_at) {
      return NextResponse.json(
        { error: "Вы уже завершили участие в первом туре" },
        { status: 403 }
      );
    }

    const { data: game, error: gameError } = await supabase
      .from("game_state")
      .select("round1_state, round1_ends_at")
      .eq("id", 1)
      .single();

    if (gameError || !game) {
      console.error("Game state error:", gameError);
      return NextResponse.json(
        { error: "Не удалось проверить состояние игры" },
        { status: 500 }
      );
    }

    if (game.round1_state !== "starting") {
      return NextResponse.json(
        { error: "Первый тур сейчас не открыт" },
        { status: 403 }
      );
    }

    if (
      !game.round1_ends_at ||
      new Date(game.round1_ends_at).getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "Время первого тура закончилось" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const zoneId = Number(body.zoneId);
    const answers = body.answers;

    if (!Number.isInteger(zoneId) || zoneId < 1 || zoneId > 5) {
      return NextResponse.json(
        { error: "Неверный номер зоны" },
        { status: 400 }
      );
    }

    if (
      !answers ||
      typeof answers !== "object" ||
      Array.isArray(answers)
    ) {
      return NextResponse.json(
        { error: "Некорректный формат ответов" },
        { status: 400 }
      );
    }

    const cleanAnswers: Record<string, string> = {};

    for (const [key, value] of Object.entries(answers)) {
      if (
        !key.trim() ||
        typeof value !== "string" ||
        !value.trim()
      ) {
        return NextResponse.json(
          { error: "Все поля ответа должны быть заполнены" },
          { status: 400 }
        );
      }

      cleanAnswers[key] = value.trim();
    }

    if (Object.keys(cleanAnswers).length === 0) {
      return NextResponse.json(
        { error: "Необходимо заполнить ответы" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc(
      "submit_round1_text_answer",
      {
        p_zone_id: zoneId,
        p_answers: cleanAnswers,
      }
    );

    if (error) {
      console.error("Round 1 answer DB error:", error);

      return NextResponse.json(
        {
          error: "Ошибка базы данных: " + error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        },
        { status: 500 }
      );
    }

    if (!data || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json(
        { error: "Не удалось получить результат проверки" },
        { status: 500 }
      );
    }

    return NextResponse.json(data[0]);
  } catch (error) {
    console.error("Round 1 API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
