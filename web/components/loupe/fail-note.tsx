/** 실패 안내 (답변·사진 공용 모양): 짧은 안내 + 버튼. 원래 오류는 콘솔에만 남긴다 */
export function FailNote({ text, children }: { text: string, children: React.ReactNode }) {
  return (
    <div className="max-w-[92%] space-y-2.5 border-l border-ink/30 pl-3 text-[14px] leading-relaxed" role="alert">
      <p>{text}</p>
      {children}
    </div>
  )
}

export const failButton = 'inline-flex items-center gap-1.5 rounded-full border border-ink/25 px-3.5 py-1.5 text-[12.5px] text-ink/75 transition-colors hover:border-ink hover:text-ink disabled:opacity-40'
