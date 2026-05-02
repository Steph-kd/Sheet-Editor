import React from 'react'

interface TooltipProps {
  text: string
  subText?: string
  position?: 'top' | 'bottom'
  children: React.ReactNode
}

export const Tooltip: React.FC<TooltipProps> = ({ text, subText, position = 'top', children }) => {
  const isBottom = position === 'bottom'
  return (
    <div className="relative group inline-flex">
      {children}
      <div className={`absolute left-1/2 -translate-x-1/2 px-2 py-1 text-xs text-white bg-gray-800 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50
        ${isBottom ? 'top-full mt-2' : 'bottom-full mb-2'}`}>
        <div>{text}</div>
        {subText && <div className="text-[10px] text-gray-300 mt-0.5">{subText}</div>}
      </div>
    </div>
  )
}
