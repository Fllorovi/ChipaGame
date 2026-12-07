
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createClient();

    // Проверяем авторизацию пользователя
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

    // Получаем общее время второго тура из базы данных
    const { data, error } = await supabase.rpc(
      "start_round2_if_needed"
    );

    if (error) {
      console.error("Round 2 start error:", error);

      if (error.message.includes("TEAM_NOT_FOUND")) {
        return NextResponse.json(
          { error: "Команда не найдена" },
          { status: 404 }
        );
      }

      if (error.message.includes("TEAM_DISQUALIFIED")) {
        return NextResponse.json(
          { error: "Доступ к игре запрещён" },
          { status: 403 }
        );
      }

      if (error.message.includes("TEAM_NOT_APPROVED")) {
        return NextResponse.json(
          { error: "Команда не допущена ко второму туру" },
          { status: 403 }
        );
      }

      if (error.message.includes("ROUND1_NOT_FINISHED")) {
        return NextResponse.json(
          { error: "ROUND1_NOT_FINISHED" },
          { status: 409 }
        );
      }

      if (error.message.includes("ROUND2_SELECTION_NOT_COMPLETED")) {
        return NextResponse.json(
          { error: "ROUND2_SELECTION_NOT_COMPLETED" },
          { status: 409 }
        );
      }

      if (error.message.includes("ROUND2_NOT_AVAILABLE")) {
        return NextResponse.json(
          { error: "ROUND2_NOT_AVAILABLE" },
          { status: 409 }
        );
      }

      if (error.message.includes("ROUND2_TIME_INCONSISTENT")) {
        return NextResponse.json(
          { error: "Некорректное время второго тура" },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const result = Array.isArray(data) ? data[0] : data;

    if (
      !result?.round2_started_at ||
      !result?.round2_ends_at
    ) {
      return NextResponse.json(
        { error: "Не удалось получить время второго тура" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      startedAt: result.round2_started_at,
      endsAt: result.round2_ends_at,
    });
  } catch (error) {
    console.error("Round 2 start API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
