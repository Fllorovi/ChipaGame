
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    console.log("ROUND2 PROGRESS API CALLED");
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Проверяем индивидуальное завершение второго тура
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("round2_finished_at")
      .eq("id", user.id)
      .maybeSingle();

    if (teamError || !team) {
      console.error("Round two team error:", teamError);

      return NextResponse.json(
        { error: "Failed to load team" },
        { status: 500 }
      );
    }

    console.log("ROUND2 PROGRESS TEAM:", {
      userId: user.id,
      team,
      finishedAt: team.round2_finished_at,
    });

    // Если команда завершила тур досрочно, запрещаем возвращение
    if (team.round2_finished_at) {
      return NextResponse.json(
        { error: "ROUND2_FINISHED" },
        { status: 410 }
      );
    }

    // Проверяем состояние второго тура до загрузки заданий
    const { data: gameState, error: gameStateError } = await supabase
      .from("game_state")
      .select("round2_state, round2_ends_at")
      .eq("id", 1)
      .single();

    if (gameStateError || !gameState) {
      console.error("Round two game state error:", gameStateError);

      return NextResponse.json(
        { error: "Failed to load game state" },
        { status: 500 }
      );
    }

    console.log("ROUND2 PROGRESS GAME STATE:", gameState);

    // Проверяем, истекло ли общее время второго тура
    const timerExpired =
      gameState.round2_ends_at !== null &&
      new Date(gameState.round2_ends_at).getTime() <= Date.now();

    // Если тур завершён или время уже вышло — возвращаем специальный код
    if (gameState.round2_state === "ending" || timerExpired) {
      return NextResponse.json(
        { error: "ROUND2_FINISHED" },
        { status: 410 }
      );
    }

    // Загружаем задания второго раунда
    const { data: tasks, error: tasksError } = await supabase
      .from("round2_tasks")
      .select("zone_id, title, description, questions, content, is_active")
      .order("zone_id");

    if (tasksError) {
      console.error("Round two tasks error:", tasksError);

      return NextResponse.json(
        { error: "Failed to load tasks" },
        { status: 500 }
      );
    }

    // Загружаем ответы команды
    const { data: answers, error: answersError } = await supabase
      .from("team_round_answers")
      .select("zone_id, selected_option, is_correct")
      .eq("team_id", user.id)
      .eq("round_number", 2)
      .order("zone_id");

    if (answersError) {
      console.error("Round two answers error:", answersError);

      return NextResponse.json(
        { error: "Failed to load answers" },
        { status: 500 }
      );
    }

    // Загружаем результат команды
    const { data: result, error: resultError } = await supabase
      .from("team_round_results")
      .select("correct_answers, total_questions")
      .eq("team_id", user.id)
      .eq("round_number", 2)
      .maybeSingle();

    if (resultError) {
      console.error("Round two result error:", resultError);

      return NextResponse.json(
        { error: "Failed to load result" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      tasks: tasks ?? [],
      answers: answers ?? [],
      result: result ?? {
        correct_answers: 0,
        total_questions: 5,
      },
    });
  } catch (error) {
    console.error("Round two progress API error:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
