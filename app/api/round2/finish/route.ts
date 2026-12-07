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
        { status: 401 },
      );
    }

    // Вызываем функцию досрочного завершения второго тура
    const { data, error } = await supabase.rpc("finish_round2_early");

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    if (!data || data.length === 0 || !data[0].finished_at) {
      return NextResponse.json(
        { error: "Не удалось получить время завершения раунда" },
        { status: 500 },
      );
    }

    // Возвращаем время индивидуального завершения
    return NextResponse.json({
      finishedAt: data[0].finished_at,
    });
  } catch {
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 },
    );
  }
}