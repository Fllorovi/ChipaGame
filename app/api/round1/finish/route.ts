
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createClient();

    // Проверяем авторизацию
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

    // Индивидуально завершаем участие команды
    const { data, error } = await supabase.rpc(
      "finish_round1_for_team"
    );

    if (error) {
      console.error("Ошибка завершения первого тура:", error);

      if (error.message.includes("TEAM_ONLY")) {
        return NextResponse.json(
          { error: "Завершить тур может только команда" },
          { status: 403 }
        );
      }

      if (error.message.includes("TEAM_NOT_FOUND")) {
        return NextResponse.json(
          { error: "Команда не найдена" },
          { status: 404 }
        );
      }

      if (error.message.includes("ROUND1_NOT_ACTIVE")) {
        return NextResponse.json(
          { error: "Первый тур уже завершён или ещё не начался" },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "Не удалось завершить участие в туре" },
        { status: 500 }
      );
    }

    const result = Array.isArray(data) ? data[0] : data;

    if (!result?.finished_at) {
      return NextResponse.json(
        { error: "Не удалось получить время завершения тура" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      finishedAt: result.finished_at,
    });
  } catch (error) {
    console.error("Ошибка API завершения первого тура:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
