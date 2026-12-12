const covers = [
  { cover: "#f18952", shade: "#c6582b", emblem: <g>
    <path d="m15 32 35-14-12 29-9-10-6 4 1-6z" fill="#fff9db" />
    <path d="M23 41l2-7 23-15-19 18Z" fill="#ffce69" />
    <path d="M16 47q5 0 6-4" strokeDasharray="2 3" />
  </g> },
  { cover: "#ffce69", shade: "#d98a32", emblem: <g>
    <path d="M15 39h35l-7 8H23z" fill="#c65643" />
    <path d="M32 14v25m0-23L17 35h15z" fill="#fffadc" />
    <path d="m36 20 11 15H36Z" fill="#e69785" />
    <path d="M17 49q5 4 10 0 5 4 10 0 5 4 10 0" stroke="#fffad9" />
  </g> },
  { cover: "#dd8190", shade: "#b45268", emblem: <g>
    <path d="m21 42-6-3 8-7 5 1 6 5 1 5-7 7-2-6" fill="#ff966b" />
    <path d="M21 39Q31 17 49 17 48 37 28 44Z" fill="#fff8dc" />
    <circle cx="36" cy="30" r="4" fill="#ffbc65" />
    <path d="m21 46-4 4m8-2-3 3" stroke="#ffe077" strokeWidth="3" />
  </g> },
  { cover: "#d9a479", shade: "#a86a43", emblem: <g>
    <path d="M18 46l3-10 20-20 9 9-20 20-13 3Z" fill="#fff4dd" />
    <path d="m21 36 14-14 9 9-14 14z" fill="#ffce69" />
    <path d="m19 43 4 4m3-7 12-12" />
  </g> },
];

export function VocabularyCover({ index, custom = false }: { index: number; custom?: boolean }) {
  const { cover, shade, emblem } = covers[custom ? 3 : index % 3];
  return <svg width="100%" viewBox="0 0 64 78" aria-hidden="true" stroke="#542e1d" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path fill={shade} d="M5 12q0-7 8-7h44v65H12q-7 0-7-6Z" />
    <path fill="#fffbe7" d="M56 57v10H12q-6 0-6-5t6-5Z" />
    <path d="M14 63h41" stroke="#e3cba6" strokeWidth="1.5"/>
    <path fill="#ef7758" d="M42 63h9v12l-5-3-4 3Z" />
    <path fill={cover} d="M5 63V11q0-8 8-8h42q4 0 4 4v47q0 5-4 5H12q-6 0-7 4Z" />
    <path d="M11 6v51" stroke={shade} strokeWidth="4"/>
    <path d="M17 9h33" stroke="white" strokeOpacity=".65" />
    {emblem}
    <path d="M49 41v7m-3.5-3.5h7m-32-28v5m-2.5-2.5h5" stroke="#fffbe7" strokeWidth="2"/>
  </svg>;
}
