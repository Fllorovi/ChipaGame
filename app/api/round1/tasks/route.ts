
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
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
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (teamError) {
      console.error("Team check error:", teamError);
      return NextResponse.json(
        { error: "Не удалось проверить команду" },
        { status: 500 }
      );
    }

    if (!team) {
      return NextResponse.json(
        { error: "Доступ разрешён только командам" },
        { status: 403 }
      );
    }

    const { data: tasks, error: tasksError } = await supabase
      .from("round1_tasks")
      .select("zone_id, title, description, questions, is_active")
      .order("zone_id", { ascending: true });

    if (tasksError) {
      console.error("Round 1 tasks error:", tasksError);
      return NextResponse.json(
        { error: "Не удалось загрузить задания" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      tasks: tasks ?? [],
    });
  } catch (error) {
    console.error("Round 1 tasks API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
