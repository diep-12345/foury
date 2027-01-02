export default function AuthCat({ state = 'idle', lookOffset = 0 }) {
    // state: 'idle' | 'watching' | 'cover' | 'peek' | 'error' | 'happy'
    const pupilX = Math.max(-3.5, Math.min(3.5, lookOffset))
    const pupilY = state === 'watching' ? 1.8 : 0

    return (
        <div
            className={`foury-cat-wrap is-${state}`}
            aria-hidden="true"
        >
            <svg
                className="foury-cat-svg"
                viewBox="0 0 140 98"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                {/* Ears */}
                <g className="foury-cat-ear foury-cat-ear-left">
                    <path
                        d="M36 46L26 14C25 10.5 29 8.5 32 10.5L56 28Z"
                        fill="#fff4ef"
                        stroke="#6c4d44"
                        strokeWidth="2.8"
                        strokeLinejoin="round"
                    />
                    <path d="M38 39L32 19L49 31Z" fill="#e7b8c0" />
                </g>
                <g className="foury-cat-ear foury-cat-ear-right">
                    <path
                        d="M104 46L114 14C115 10.5 111 8.5 108 10.5L84 28Z"
                        fill="#fff4ef"
                        stroke="#6c4d44"
                        strokeWidth="2.8"
                        strokeLinejoin="round"
                    />
                    <path d="M102 39L108 19L91 31Z" fill="#e7b8c0" />
                </g>

                {/* Head */}
                <path
                    d="M30 62C30 39 46 25 70 25C94 25 110 39 110 62C110 82 94 92 70 92C46 92 30 82 30 62Z"
                    fill="#fff4ef"
                    stroke="#6c4d44"
                    strokeWidth="2.8"
                />

                {/* Blush cheeks */}
                <ellipse cx="44" cy="68" rx="8" ry="4.5" fill="#efc2c8" opacity="0.72" />
                <ellipse cx="96" cy="68" rx="8" ry="4.5" fill="#efc2c8" opacity="0.72" />

                {/* Eyes: Open */}
                <g className="foury-cat-eye-open foury-cat-eye-left">
                    <ellipse cx="52" cy="56" rx="7.5" ry="8" fill="#563b32" />
                    <g
                        className="foury-cat-pupil"
                        style={{ transform: `translate(${pupilX}px, ${pupilY}px)` }}
                    >
                        <circle cx="52" cy="55.5" r="3" fill="#fffaf8" />
                        <circle cx="55.2" cy="58.6" r="1.2" fill="#fffaf8" />
                    </g>
                </g>
                <g className="foury-cat-eye-open foury-cat-eye-right">
                    <ellipse cx="88" cy="56" rx="7.5" ry="8" fill="#563b32" />
                    <g
                        className="foury-cat-pupil"
                        style={{ transform: `translate(${pupilX}px, ${pupilY}px)` }}
                    >
                        <circle cx="88" cy="55.5" r="3" fill="#fffaf8" />
                        <circle cx="91.2" cy="58.6" r="1.2" fill="#fffaf8" />
                    </g>
                </g>

                {/* Eyes: Closed / Wink */}
                <path
                    className="foury-cat-eye-closed foury-cat-closed-left"
                    d="M44 56C47 61 57 61 60 56"
                    stroke="#563b32"
                    strokeWidth="3"
                    strokeLinecap="round"
                />
                <path
                    className="foury-cat-eye-closed foury-cat-closed-right"
                    d="M80 56C83 61 93 61 96 56"
                    stroke="#563b32"
                    strokeWidth="3"
                    strokeLinecap="round"
                />

                {/* Eyes: Happy ^ ^ */}
                <path
                    className="foury-cat-eye-happy"
                    d="M44 58C47 51 57 51 60 58"
                    stroke="#563b32"
                    strokeWidth="3"
                    strokeLinecap="round"
                />
                <path
                    className="foury-cat-eye-happy"
                    d="M80 58C83 51 93 51 96 58"
                    stroke="#563b32"
                    strokeWidth="3"
                    strokeLinecap="round"
                />

                {/* Nose */}
                <path
                    d="M66.5 64C68.5 62.6 71.5 62.6 73.5 64C72.2 66.8 70.8 68 70 68C69.2 68 67.8 66.8 66.5 64Z"
                    fill="#c27a88"
                />

                {/* Mouth */}
                <path
                    className="foury-cat-mouth-smile"
                    d="M62 71C64.5 75 68.5 75 70 70.8C71.5 75 75.5 75 78 71"
                    stroke="#6c4d44"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    className="foury-cat-mouth-oops"
                    d="M65 74C67.5 71 72.5 71 75 74"
                    stroke="#6c4d44"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                />

                {/* Paws that rise up to cover eyes */}
                <g className="foury-cat-paw foury-cat-paw-left">
                    <path
                        d="M36 96C36 74 41 48 53 48C63 48 67 66 66 96Z"
                        fill="#fff4ef"
                        stroke="#6c4d44"
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                    />
                    <ellipse cx="52" cy="60" rx="5.5" ry="4.5" fill="#e7b8c0" />
                    <circle cx="46" cy="53.5" r="2.2" fill="#e7b8c0" />
                    <circle cx="52" cy="51.5" r="2.2" fill="#e7b8c0" />
                    <circle cx="58" cy="53.5" r="2.2" fill="#e7b8c0" />
                </g>

                <g className="foury-cat-paw foury-cat-paw-right">
                    <path
                        d="M104 96C104 74 99 48 87 48C77 48 73 66 74 96Z"
                        fill="#fff4ef"
                        stroke="#6c4d44"
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                    />
                    <ellipse cx="88" cy="60" rx="5.5" ry="4.5" fill="#e7b8c0" />
                    <circle cx="82" cy="53.5" r="2.2" fill="#e7b8c0" />
                    <circle cx="88" cy="51.5" r="2.2" fill="#e7b8c0" />
                    <circle cx="94" cy="53.5" r="2.2" fill="#e7b8c0" />
                </g>

                {/* Little gripping paws resting on the password input bar */}
                <g className="foury-cat-grip">
                    <rect
                        x="38"
                        y="81"
                        width="16"
                        height="12"
                        rx="6"
                        fill="#fff4ef"
                        stroke="#6c4d44"
                        strokeWidth="2.4"
                    />
                    <rect
                        x="86"
                        y="81"
                        width="16"
                        height="12"
                        rx="6"
                        fill="#fff4ef"
                        stroke="#6c4d44"
                        strokeWidth="2.4"
                    />
                </g>
            </svg>
        </div>
    )
}
