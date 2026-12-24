import React from 'react';

// Человечки иллюстрируют желания, а не занятые места или реальные анкеты.
const colors = ['#e2a03f', '#5b7b68', '#e88b74', '#3b729e', '#f4efea', '#d95c3c', '#e2a03f', '#e88b74'];
function Person({ x, y, i, back }: { x: number; y: number; i: number; back?: boolean }) {
  const hair = ['#2b2623', '#754232', '#2b2623', '#e2a03f'][i % 4];
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-26 31Q-25 4 0 4T26 31Z" fill={colors[i]} />
    <path d="M-14 30v-7m28 7v-7" />
    <circle cy="-7" r="18" fill={back ? hair : i % 3 ? '#ffdfbc' : '#c98662'} />
    {i % 2 === 1 && <circle cx="8" cy="-25" r="8" fill={hair} />}
    {!back && <>
      <path d="M-18-6Q-22-29 1-27Q21-27 18-7L10-16Q2-9-6-13L-9-17Z" fill={hair} />
      <path d="M-6-6v2m12-2v2M-3 1q3 3 6 0" />
    </>}
  </g>;
}

export function WishArt({ cinema, count, joined }: { cinema: boolean; count: number; joined: boolean }) {
  const seats = [[58,80],[128,43],[204,43],[274,80],[40,153],[292,153],[105,206],[222,206]];
  const people = Math.min(count, (cinema ? 5 : 7) + Number(joined));
  return <svg aria-hidden="true" viewBox={cinema ? '0 0 332 231' : '0 0 332 248'} fill="none" stroke="#2b2623" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    {cinema ? <>
      <path d="M16 8Q166 27 316 8V100Q166 85 16 100Z" fill="#ffdf9a" />
      <path d="M37 33l20 8m-23 13h18m228-13 18-10m-15 25h18" />
      <text x="166" y="68" textAnchor="middle" fill="#2b2623" stroke="none" className="font-hand" fontSize="37">{joined ? 'Выберем сеанс?' : 'Кто со мной?'}</text>
      {seats.slice(0,6).map((_, i) => <g key={i} transform={`translate(${74+i%3*92} ${i<3?137:198})`}>
        <rect x="-42" y="-23" width="84" height="54" rx="15" fill="#9e402b" />
        {i < people ? <Person x={0} y={0} i={i}/> : i === 5 && !joined && <path d="M-10 4h20M0-6v20" stroke="#ffdf9a" strokeWidth="4" />}
        <path d="M-41 31v-9q41-9 82 0v9Z" fill="#d95c3c" />
      </g>)}
    </> : <>
      <ellipse cx="166" cy="147" rx="146" ry="92" fill="#e2a03f33" stroke="none" />
      {seats.slice(0, Math.min(4,people)).map(([x,y],i) => <Person key={i} x={x} y={y} i={i}/>)}
      <ellipse cx="166" cy="128" rx="117" ry="58" fill="#9a641a" />
      <ellipse cx="166" cy="122" rx="117" ry="58" fill="#fffdf9" />
      <path d="M150 123l31 3-4 18-31-4z" fill="#ffdf9a" />
      <path d="M153 129l20 2m-21 4 11 1" />
      {seats.slice(0,people).map((_,i) => {
        const a = (i+.45)*Math.PI/4;
        return <g key={i} transform={`translate(${166+83*Math.cos(a)} ${123+37*Math.sin(a)})`}>
          <circle cx="10" r="4"/><path d="M-9-5v7q8 14 18 0v-7" fill={colors[i]} />
          <ellipse cy="-5" rx="9" ry="4" fill="#754232" />
        </g>;
      })}
      {seats.slice(4,people).map(([x,y],i) => <Person key={i} x={x} y={y} i={i+4} back={i>=2}/>)}
      {!joined && <><rect x="194" y="185" width="56" height="48" rx="16" strokeDasharray="4 5" fill="#faf7f2"/><path d="M222 199v20m-10-10h20" stroke="#d95c3c" strokeWidth="4"/></>}
    </>}
  </svg>;
}
