
"use client";

type TableBlock = {
  type: "table";
  headers: string[];
  rows: string[][];
};

type TableBlockEditorProps = {
  block: TableBlock;
  onChange: (block: TableBlock) => void;
};

export default function TableBlockEditor({
  block,
  onChange,
}: TableBlockEditorProps) {
  function updateHeader(columnIndex: number, value: string) {
    const headers = [...block.headers];
    headers[columnIndex] = value;

    onChange({
      ...block,
      headers,
    });
  }

  function updateCell(
    rowIndex: number,
    columnIndex: number,
    value: string
  ) {
    const rows = block.rows.map((row) => [...row]);
    rows[rowIndex][columnIndex] = value;

    onChange({
      ...block,
      rows,
    });
  }

  function addColumn() {
    const nextColumnNumber = block.headers.length + 1;

    onChange({
      ...block,
      headers: [...block.headers, `Столбец ${nextColumnNumber}`],
      rows: block.rows.map((row) => [...row, ""]),
    });
  }

  function removeColumn(columnIndex: number) {
    if (block.headers.length <= 1) return;

    onChange({
      type: "table",
      headers: block.headers.filter((_, index) => index !== columnIndex),
      rows: block.rows.map((row) =>
        row.filter((_, index) => index !== columnIndex)
      ),
    });
  }

  function addRow() {
    onChange({
      ...block,
      rows: [
        ...block.rows,
        block.headers.map(() => ""),
      ],
    });
  }

  function removeRow(rowIndex: number) {
    if (block.rows.length <= 1) return;

    onChange({
      ...block,
      rows: block.rows.filter((_, index) => index !== rowIndex),
    });
  }

  const gridStyle = {
    gridTemplateColumns: `repeat(${block.headers.length}, minmax(170px, 1fr))`,
    minWidth: `${block.headers.length * 190}px`,
  };

  const inputClass =
    "w-full min-w-0 rounded-lg border border-white/10 bg-[#07172F] px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-[#55A4FE]/60";

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#55A4FE]/20 bg-[#55A4FE]/[0.05] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="font-bold text-white">
              Конструктор таблицы
            </h4>
            <p className="mt-1 text-xs text-white/45">
              Нажми на ячейку, чтобы изменить её содержимое.
            </p>
          </div>

          <span className="rounded-lg border border-white/10 bg-[#07172F] px-3 py-2 text-xs text-white/55">
            {block.headers.length} столб. · {block.rows.length} строк
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <div className="min-w-full p-3">
          <div className="grid gap-2" style={gridStyle}>
            {block.headers.map((header, columnIndex) => (
              <div
                key={columnIndex}
                className="min-w-0 rounded-lg border border-[#55A4FE]/25 bg-[#12345A] p-2"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#8CC5FF]">
                    Столбец {columnIndex + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeColumn(columnIndex)}
                    disabled={block.headers.length <= 1}
                    aria-label={`Удалить столбец ${columnIndex + 1}`}
                    title="Удалить столбец"
                    className="rounded-md px-2 py-1 text-sm text-red-300 transition hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-20"
                  >
                    ×
                  </button>
                </div>

                <input
                  value={header}
                  onChange={(event) =>
                    updateHeader(columnIndex, event.target.value)
                  }
                  placeholder={`Название ${columnIndex + 1}`}
                  aria-label={`Заголовок столбца ${columnIndex + 1}`}
                  className="w-full rounded-md border border-white/10 bg-[#07172F] px-2.5 py-2 text-sm font-bold text-white outline-none placeholder:text-white/30 focus:border-[#55A4FE]/60"
                />
              </div>
            ))}
          </div>

          <div className="mt-2 space-y-2">
            {block.rows.map((row, rowIndex) => (
              <div
                key={rowIndex}
                className="group relative grid gap-2"
                style={gridStyle}
              >
                {block.headers.map((header, columnIndex) => (
                  <div key={columnIndex} className="min-w-0">
                    <input
                      value={row[columnIndex] ?? ""}
                      onChange={(event) =>
                        updateCell(
                          rowIndex,
                          columnIndex,
                          event.target.value
                        )
                      }
                      placeholder={
                        header.trim()
                          ? `Введите значение`
                          : `Строка ${rowIndex + 1}`
                      }
                      aria-label={`Строка ${rowIndex + 1}, столбец ${columnIndex + 1}`}
                      className={inputClass}
                    />
                  </div>
                ))}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeRow(rowIndex)}
                    disabled={block.rows.length <= 1}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-20"
                  >
                    Удалить строку {rowIndex + 1}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={addRow}
          className="rounded-lg border border-[#55A4FE]/25 bg-[#55A4FE]/10 px-4 py-2.5 text-sm font-bold text-[#8CC5FF] transition hover:bg-[#55A4FE]/20"
        >
          + Добавить строку
        </button>

        <button
          type="button"
          onClick={addColumn}
          className="rounded-lg border border-[#55A4FE]/25 bg-[#55A4FE]/10 px-4 py-2.5 text-sm font-bold text-[#8CC5FF] transition hover:bg-[#55A4FE]/20"
        >
          + Добавить столбец
        </button>
      </div>

      <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-3">
        <p className="text-xs leading-relaxed text-white/40">
          <strong className="text-white/60">Подсказка:</strong>{" "}
          верхняя часть таблицы — это заголовки. Ниже заполняются
          обычные ячейки. При удалении столбца его данные во всех
          строках тоже удаляются.
        </p>
      </div>
    </div>
  );
}
