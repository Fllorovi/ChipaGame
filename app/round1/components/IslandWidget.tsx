
"use client";

import { useEffect, useState } from "react";
import { getIslandState } from "../constants";

export type IslandEvent = { type: "correct" | "wrong"; id: number } | null;

export default function IslandWidget({
  waterLevel,
  event,
}: {
  waterLevel: number;
  event?: IslandEvent;
}) {
  const s = getIslandState(waterLevel);
  const [prevWaterLevel, setPrevWaterLevel] = useState(waterLevel);
  const [reacting, setReacting] = useState(false);
  const [flash, setFlash] = useState<"correct" | "wrong" | null>(null);

  useEffect(() => {
    if (waterLevel !== prevWaterLevel) {
      setReacting(true);
      const id = setTimeout(() => setReacting(false), 800);
      setPrevWaterLevel(waterLevel);
      return () => clearTimeout(id);
    }
  }, [waterLevel, prevWaterLevel]);

  useEffect(() => {
    if (!event) return;
    setFlash(event.type);
    const id = setTimeout(() => setFlash(null), 1500);
    return () => clearTimeout(id);
  }, [event?.id]);

  return (
    <div
      className="island-widget absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 flex flex-col items-center"
      style={{
        width: "clamp(170px, 26vw, 275px)",
        maxWidth: "calc(100vw - 24px)",
        transformOrigin: "bottom right",
      }}
    >
      <div
        className={`relative w-full aspect-[275/202] overflow-hidden rounded-xl sm:rounded-2xl border-2 border-[#55baff] shadow-[0_0_7px_rgba(65,170,255,0.4),0_10px_40px_rgba(0,0,0,0.8)] bg-[#071b2b] ${
          reacting ? "island-react" : ""
        }`}
      >
        <svg
          viewBox="0 0 400 300"
          className="absolute inset-0 w-full h-full"
          preserveAspectRatio="xMidYMid slice"
          style={{
            filter: "saturate(1.15) contrast(1.08) brightness(1.04)",
          }}
        >
          <defs>
            <linearGradient id="profileSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.skyTop} />
              <stop offset="65%" stopColor={s.skyMid} />
              <stop offset="100%" stopColor={s.skyHorizon} />
            </linearGradient>

            <linearGradient id="profileSea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.waterSurface} />
              <stop offset="45%" stopColor={s.waterMid} />
              <stop offset="100%" stopColor={s.waterDeep} />
            </linearGradient>

            <linearGradient id="profileRock" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#77766b" />
              <stop offset="35%" stopColor="#514f48" />
              <stop offset="100%" stopColor="#292f32" />
            </linearGradient>

            <linearGradient id="profileCliff" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#393c38" />
              <stop offset="50%" stopColor="#656157" />
              <stop offset="100%" stopColor="#303a38" />
            </linearGradient>

            <linearGradient id="profileSand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b6a17b" />
              <stop offset="100%" stopColor="#76664e" />
            </linearGradient>

            <linearGradient id="profileGrass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#526b43" />
              <stop offset="100%" stopColor="#293c2c" />
            </linearGradient>

            <linearGradient id="profileTree" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#405c3c" />
              <stop offset="100%" stopColor="#1c3025" />
            </linearGradient>

            <linearGradient id="profileDeep" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.waterMid} stopOpacity="0.85" />
              <stop offset="100%" stopColor="#020914" stopOpacity="0.98" />
            </linearGradient>

            <radialGradient id="profileGlow">
              <stop offset="0%" stopColor="#d7e9f2" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#d7e9f2" stopOpacity="0" />
            </radialGradient>

            <filter id="profileShadow">
              <feDropShadow
                dx="0"
                dy="7"
                stdDeviation="7"
                floodColor="#000"
                floodOpacity="0.5"
              />
            </filter>

            <filter id="profileBlur">
              <feGaussianBlur stdDeviation="5" />
            </filter>

            <filter id="profileGlowFilter">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* НЕБО */}
          <rect width="400" height="300" fill="url(#profileSky)" />
          <ellipse
            cx="300"
            cy="45"
            rx="115"
            ry="75"
            fill="url(#profileGlow)"
            opacity={s.glow}
          />

          {/* ДАЛЬНИЙ ГОРИЗОНТ */}
          <path
            d="M0 166 Q45 158 90 164 T180 162 T270 165 T400 160 L400 210 L0 210Z"
            fill="#233e46"
            opacity="0.35"
          />
          <path
            d="M0 178 Q60 170 120 177 T240 175 T400 176"
            stroke="#b6cbd0"
            strokeWidth="1.5"
            fill="none"
            opacity="0.25"
          />

          {/* ОБЛАКА */}
          <g opacity={0.16 * s.cloudCalm} filter="url(#profileBlur)">
            <ellipse cx="70" cy="48" rx="50" ry="7" fill="#d4e0df" />
            <ellipse cx="285" cy="65" rx="65" ry="8" fill="#d4e0df" />
          </g>

          <g opacity={s.cloudStorm} filter="url(#profileBlur)">
            <ellipse cx="80" cy="38" rx="75" ry="17" fill="#101c29" />
            <ellipse cx="180" cy="32" rx="90" ry="18" fill="#101c29" />
            <ellipse cx="320" cy="45" rx="80" ry="19" fill="#101c29" />
          </g>

          {/* ДАЛЬНИЕ ПТИЦЫ */}
          <g
            fill="none"
            stroke="#d7e1df"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity={0.55 * s.cloudCalm}
          >
            <path d="M55 92 Q62 85 69 92 Q76 85 83 92" />
            <path d="M300 112 Q307 105 314 112 Q321 105 328 112" />
          </g>

          {/* МОРЕ ЗА ОСТРОВОМ */}
          <rect
            x="0"
            y="185"
            width="400"
            height="115"
            fill="url(#profileSea)"
          />

          {/* ОТРАЖЕНИЕ ОСТРОВА */}
          <path
            d="M65 194 Q110 199 145 197 L205 170 L265 193 Q310 200 350 192 L350 230 L65 230Z"
            fill="#172f35"
            opacity="0.25"
            filter="url(#profileBlur)"
          />

          {/* ОСТРОВ В ПРОФИЛЬ */}
          <g filter="url(#profileShadow)">
            {/* Нижняя масса острова */}
            <path
              d="
                M48 201
                Q62 188 85 186
                L112 177
                L133 161
                L151 145
                L169 126
                L188 111
                L207 105
                L226 112
                L245 127
                L264 143
                L281 157
                L302 170
                L328 179
                L351 189
                Q365 197 370 207
                L356 222
                L335 231
                L300 238
                L250 242
                L195 240
                L140 235
                L91 226
                L62 216Z
              "
              fill="url(#profileRock)"
            />

            {/* Скальный передний склон */}
            <path
              d="
                M48 201
                L85 186
                L112 177
                L133 161
                L151 145
                L169 126
                L188 111
                L207 105
                L226 112
                L245 127
                L264 143
                L281 157
                L302 170
                L328 179
                L351 189
                L370 207
                L356 222
                L335 231
                L300 238
                L250 242
                L195 240
                L140 235
                L91 226
                L62 216Z
              "
              fill="url(#profileCliff)"
            />

            {/* Каменные уступы */}
            <path
              d="M75 199 L119 181 L139 184 L105 205 L82 212Z"
              fill="#777367"
              opacity="0.55"
            />
            <path
              d="M145 157 L176 128 L190 136 L166 163 L135 180Z"
              fill="#858071"
              opacity="0.55"
            />
            <path
              d="M226 130 L250 145 L266 164 L245 157Z"
              fill="#8a806c"
              opacity="0.4"
            />
            <path
              d="M285 169 L322 183 L345 198 L313 192Z"
              fill="#8a806c"
              opacity="0.35"
            />

            {/* Песчаный берег */}
            <path
              d="
                M48 201
                Q62 188 85 186
                L112 177
                L133 161
                L151 145
                L169 126
                L188 111
                L207 105
                L226 112
                L245 127
                L264 143
                L281 157
                L302 170
                L328 179
                L351 189
                Q360 194 365 201
                Q340 192 319 190
                Q290 181 270 164
                Q244 143 224 128
                Q207 116 192 126
                Q168 144 150 163
                Q126 184 104 194
                Q78 204 48 201Z
              "
              fill="url(#profileSand)"
            />

            {/* Тёмная почва под травой */}
            <path
              d="
                M83 190
                Q116 174 139 155
                Q174 119 202 113
                Q225 112 251 139
                Q279 166 306 179
                Q333 187 350 196
                Q316 188 287 180
                Q259 168 235 143
                Q215 123 198 127
                Q175 139 151 166
                Q122 190 83 190Z
              "
              fill="#283d2d"
            />

            {/* Верх острова — неровная линия растительности */}
            <path
              d="
                M83 190
                Q102 176 117 174
                Q126 166 137 164
                Q145 150 157 148
                Q164 133 178 130
                Q187 115 201 115
                Q213 109 226 119
                Q239 122 246 135
                Q260 139 267 153
                Q281 155 288 168
                Q308 173 321 184
                Q336 186 350 196
                Q320 190 299 183
                Q275 176 256 156
                Q234 136 219 129
                Q202 119 185 135
                Q165 153 148 171
                Q119 191 83 190Z
              "
              fill="url(#profileGrass)"
            />

            {/* Пятна земли и мха */}
            <path
              d="M105 181 Q132 160 153 151 Q168 140 181 137 Q162 159 143 175 Q124 186 105 181Z"
              fill="#62704a"
              opacity="0.65"
            />
            <path
              d="M224 130 Q246 141 263 160 Q278 174 296 180 Q271 176 251 158Z"
              fill="#64704b"
              opacity="0.5"
            />

            {/* СУХИЕ СТВОЛЫ */}
            <g
              stroke="#40372d"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
            >
              <path d="M116 177 Q112 158 119 143" />
              <path d="M119 150 L108 139 M118 158 L128 146" />
              <path d="M284 169 Q289 151 283 137" />
              <path d="M285 148 L297 138 M285 157 L273 146" />
            </g>

            {/* ДЕРЕВЬЯ — СИЛУЭТЫ */}
            <g fill="url(#profileTree)">
              <path d="M105 164 L108 136 L99 147 L108 119 L116 139 L125 126 L119 151 L128 143 L119 166Z" />
              <path d="M139 151 L143 119 L132 131 L143 101 L153 125 L162 112 L154 141 L163 134 L153 155Z" />
              <path d="M175 130 L179 95 L166 110 L180 78 L193 105 L205 91 L193 121 L204 113 L193 134Z" />
              <path d="M215 126 L220 91 L207 105 L221 72 L234 99 L246 86 L235 117 L246 110 L235 132Z" />
              <path d="M254 150 L258 119 L246 132 L260 102 L271 128 L281 116 L271 142 L281 135 L270 155Z" />
              <path d="M310 181 L314 151 L303 164 L316 134 L327 160 L338 148 L328 173 L338 166 L327 184Z" />
            </g>

            {/* Ветки и сухие кусты */}
            <g
              fill="none"
              stroke="#303b2e"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M153 153 L147 137 M150 146 L140 140 M151 146 L159 136" />
              <path d="M236 133 L231 117 M234 125 L224 119 M235 125 L243 115" />
              <path d="M324 179 L319 164 M322 172 L313 167 M323 172 L332 163" />
            </g>

            {/* Камни у основания */}
            <g fill="#454941">
              <ellipse cx="78" cy="212" rx="13" ry="5" />
              <ellipse cx="126" cy="224" rx="11" ry="4" />
              <ellipse cx="181" cy="231" rx="16" ry="5" />
              <ellipse cx="246" cy="232" rx="12" ry="4" />
              <ellipse cx="318" cy="220" rx="15" ry="5" />
              <ellipse cx="350" cy="207" rx="9" ry="4" />
            </g>

            {/* Мелкие детали скал */}
            <g
              stroke="#aaa18a"
              strokeWidth="1"
              opacity="0.45"
              fill="none"
            >
              <path d="M92 195 L104 189 L113 190" />
              <path d="M146 173 L159 160 L165 159" />
              <path d="M173 143 L185 132" />
              <path d="M270 166 L283 177 L296 181" />
              <path d="M306 196 L323 202" />
            </g>
          </g>

          {/* ВЕТЕР */}
          <g
            opacity={s.wind}
            stroke="#d8e6e9"
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
          >
            <g className="animate-[wind-blow_5s_ease-in-out_infinite]">
              <path d="M20 126 Q50 118 80 126" opacity="0.45" />
              <path d="M275 88 Q310 80 345 88" opacity="0.35" />
            </g>
          </g>

          {/* МОЛНИИ */}
          <g
            opacity={s.lightning}
            stroke="#d8eaff"
            strokeWidth="1.5"
            fill="none"
            className="island-bolt-ambient"
          >
            <path d="M100 8 L92 28 L103 31 L95 49" />
            <path d="M315 8 L307 28 L318 31 L309 48" />
          </g>

          {flash === "wrong" && (
            <g
              key={event?.id}
              stroke="#eaf6ff"
              strokeWidth="2"
              fill="none"
              filter="url(#profileGlowFilter)"
              className="island-bolt"
            >
              <path d="M200 0 L188 40 L204 44 L186 92" />
              <path d="M200 0 L212 34 L198 38 L214 78" opacity="0.7" />
            </g>
          )}

          {/* ПОДВОДНЫЕ СКАЛЫ И КОРНИ */}
          <g opacity={0.45 + s.t * 0.3}>
            <path
              d="M65 218 Q95 226 125 233 L145 280 L90 280Z"
              fill="#1b2c31"
              opacity="0.6"
            />
            <path
              d="M260 239 L310 224 L350 215 L375 270 L275 280Z"
              fill="#17282e"
              opacity="0.7"
            />
            <g
              stroke="#202f2b"
              strokeWidth="3"
              fill="none"
              opacity="0.8"
            >
              <path d="M115 218 Q110 239 122 251 L116 273" />
              <path d="M119 245 L103 254 M120 255 L135 267" />
              <path d="M302 229 Q298 247 308 260 L300 280" />
              <path d="M305 249 L320 260 M305 258 L289 271" />
            </g>
          </g>

          {/* ПОДВОДНЫЙ СВЕТ */}
          <rect
            x="0"
            y="190"
            width="400"
            height="110"
            fill="url(#profileGlow)"
            opacity={0.2 + s.t * 0.3}
          />

          {/* ПОДВОДНЫЕ РАСТЕНИЯ */}
          <g
            stroke="#294d3b"
            strokeWidth="2"
            fill="none"
            opacity={0.35 + s.t * 0.25}
          >
            <path d="M35 300 Q43 275 35 250 Q28 237 35 222" />
            <path d="M42 300 Q52 278 46 258" />
            <path d="M370 300 Q360 278 370 253 Q378 240 370 226" />
            <path d="M360 300 Q350 278 357 258" />
            <path d="M200 300 Q210 276 201 255" />
          </g>

          {/* ПОДВОДНЫЕ ПУЗЫРЬКИ */}
          <g
            fill="none"
            stroke="#b8e4ed"
            strokeWidth="1"
            opacity={0.25 + s.foam * 0.35}
          >
            <circle cx="75" cy="250" r="2" />
            <circle cx="81" cy="235" r="1.5" />
            <circle cx="270" cy="266" r="2.5" />
            <circle cx="278" cy="249" r="1.5" />
            <circle cx="180" cy="275" r="2" />
          </g>

          {/* ВОЛНЫ НА ПОВЕРХНОСТИ */}
          <g className="animate-[wave-move_8s_linear_infinite]">
            <path
              d="M0 190 Q25 184 50 190 T100 190 T150 190 T200 190 T250 190 T300 190 T350 190 T400 190"
              stroke="#d4edf1"
              strokeWidth={1 + s.waveAmp * 0.5}
              fill="none"
              opacity={0.5 + s.foam * 0.3}
            />
            <path
              d="M0 195 Q25 189 50 195 T100 195 T150 195 T200 195 T250 195 T300 195 T350 195 T400 195"
              stroke="#8ac8e0"
              strokeWidth="1"
              fill="none"
              opacity="0.35"
            />
          </g>
        </svg>

        {/* ПОДНИМАЮЩАЯСЯ ВОДА */}
        <div
          className={`absolute bottom-0 left-0 w-full transition-all duration-1000 ease-in-out z-20 ${
            flash === "wrong" ? "island-surge" : ""
          }`}
          style={{
            height: `${waterLevel}%`,
            background: `linear-gradient(to top, ${s.waterDeep}f2, ${s.waterMid}b3 55%, ${s.waterSurface}66)`,
          }}
        >
          <div className="absolute top-0 left-0 w-full overflow-hidden leading-none">
            <svg
              viewBox="0 0 1200 120"
              preserveAspectRatio="none"
              className="w-[200%] h-8 animate-[wave-move_8s_linear_infinite]"
            >
              <path
                d="M0,60 C150,120 300,0 450,60 C600,120 750,0 900,60 C1050,120 1200,0 1200,60 L1200,120 L0,120 Z"
                fill="#ffffff"
                opacity={0.2 + s.foam * 0.2}
              />
            </svg>
            <svg
              viewBox="0 0 1200 120"
              preserveAspectRatio="none"
              className="w-[200%] h-8 absolute top-1 animate-[wave-move_12s_linear_infinite_reverse]"
            >
              <path
                d="M0,60 C150,120 300,0 450,60 C600,120 750,0 900,60 C1050,120 1200,0 1200,60 L1200,120 L0,120 Z"
                fill="#b8dde8"
                opacity={0.25 + s.foam * 0.25}
              />
            </svg>
          </div>
        </div>

        {/* ДОЖДЬ */}
        <div
          className="absolute inset-0 pointer-events-none z-20 island-rain"
          style={{ opacity: s.rain * 0.5 }}
        >
          <svg viewBox="0 0 400 300" className="w-full h-full">
            <g
              stroke="#b6d6e5"
              strokeWidth="0.8"
              strokeLinecap="round"
            >
              {Array.from({ length: 22 }).map((_, i) => {
                const x = 8 + i * 18;
                const y = (i % 5) * 14;
                return (
                  <line
                    key={i}
                    x1={x}
                    y1={y}
                    x2={x - 3}
                    y2={y + 10}
                  />
                );
              })}
            </g>
          </svg>
        </div>

        {/* ЛУЧ ПРИ УСПЕХЕ */}
        {flash === "correct" && (
          <div className="absolute inset-0 pointer-events-none z-30 island-sunray">
            <div className="absolute inset-0 bg-sky-100/10" />
            <div
              className="absolute top-0 right-1/4 w-16 h-full rotate-12"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(220,240,255,0.2), transparent)",
              }}
            />
          </div>
        )}

        {/* ИНДИКАТОР СОСТОЯНИЯ */}
        <div
          className="absolute top-2 left-2 rounded-lg border px-2.5 py-1.5 backdrop-blur-md z-30 shadow-lg"
          style={{
            background: "rgba(0,0,0,0.72)",
            borderColor: `${s.toneColor}88`,
          }}
        >
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                s.tone === "critical" ? "animate-pulse" : ""
              }`}
              style={{
                background: s.toneColor,
                boxShadow: `0 0 6px ${s.toneColor}`,
              }}
            />
            <span
              className="text-[10px] font-bold tracking-wider"
              style={{ color: s.toneColor }}
            >
              {s.label}
            </span>
          </div>
          <span className="mt-0.5 block text-[8px] leading-tight text-white/60">
            {s.description}
          </span>
        </div>
      </div>
    </div>
  );
}
