/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'bg': '#F8F9FA',
        'card': '#FFFFFF',
        'primary': '#4080FF',
        'divider': '#E5E7EB',
        'title': '#1E293B',
        'body': '#334155',
        'aux': '#64748B',
        'weak': '#94A3B8',
        'cell-selected': '#F5F7FF',
        'cell-hover': '#FAFAFA',
        'scrollbar': '#E5E7EB',
        'scrollbar-hover': '#C9CDD4',
      },
      borderRadius: {
        'btn-lg': '12px',
        'btn-sm': '8px',
      },
      boxShadow: {
        'card': '0 2px 12px rgba(0,0,0,0.03)',
      },
    },
  },
  plugins: [],
}
