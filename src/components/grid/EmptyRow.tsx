import { Cell } from './Cell'

type Props = {
  length: number
}

export const EmptyRow = ({ length }: Props) => {
  const emptyCells = Array.from(Array(length))

  return (
    <div className="mb-1 flex justify-center">
      {emptyCells.map((_, i) => (
        <Cell key={i} />
      ))}
    </div>
  )
}
