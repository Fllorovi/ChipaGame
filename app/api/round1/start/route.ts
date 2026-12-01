
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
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

    const { data, error } = await supabase.rpc(
      "start_round1_if_needed"
    );

    if (error) {
      console.error("Round 1 start error:", error);

      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const result = Array.isArray(data) ? data[0] : data;

    if (!result?.round1_started_at || !result?.round1_ends_at) {
      return NextResponse.json(
        { error: "Не удалось получить время раунда" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      status: result.status,
      startedAt: result.round1_started_at,
      endsAt: result.round1_ends_at,
    });
  } catch (error) {
    console.error("Round 1 start API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
