import { ArrowLeft, Construction } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

interface PlaceholderPageProps {
  title: string
  description: string
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  const navigate = useNavigate()

  return (
    <section className="space-y-6 fade-in">
      <div className="pb-3 border-b border-slate-200">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-xs text-slate-500 hover:text-finca-green font-bold flex items-center gap-1 mb-2 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al Inicio</span>
        </button>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm flex flex-col items-center text-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-finca-purpleLight text-finca-green border border-finca-purple/40 flex items-center justify-center">
          <Construction className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Módulo en preparación</h2>
        <p className="text-sm text-slate-500 max-w-md">{description}</p>
      </div>
    </section>
  )
}
