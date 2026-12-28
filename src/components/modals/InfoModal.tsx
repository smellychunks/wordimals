import { Game } from '../../lib/games'
import { Cell } from '../grid/Cell'
import { BaseModal } from './BaseModal'

type Props = {
  isOpen: boolean
  handleClose: () => void
  game?: Game
}

export const InfoModal = ({
  isOpen,
  handleClose,
  game = 'wordimals',
}: Props) => {
  if (game === 'hexicon') {
    return (
      <BaseModal title="How to play" isOpen={isOpen} handleClose={handleClose}>
        <p className="text-sm text-gray-500 dark:text-gray-300">
          Make words of 4 or more letters from the seven letters. Every word
          must use the yellow centre letter. Letters can be used more than once.
        </p>
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-300">
          A 4-letter word scores 1 point; longer words score one point per
          letter. A pangram uses all seven letters and earns 7 bonus points.
        </p>
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-300">
          Any word in the dictionary counts and scores, rare ones too. Your rank
          runs from Beginner up to Queen Bee and is measured against the points
          available from everyday words. Reach Genius for a win in your stats,
          or find every everyday word to become Queen Bee. You can give up at
          any time to see all the words.
        </p>
      </BaseModal>
    )
  }
  if (game === 'middling') {
    return (
      <BaseModal title="How to play" isOpen={isOpen} handleClose={handleClose}>
        <p className="text-sm text-gray-500 dark:text-gray-300">
          A secret word sits alphabetically between the two bars. Type any
          English word to guess; you get 10 tries.
        </p>
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-300">
          Each bar shows the closest word so far on that side and how many words
          (from a list of about 105,000, without the very obscure ones) lie
          between it and the secret. The bars fill and turn from red to green as
          you close in. Both start about 10,000 words away.
        </p>
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-300">
          Tip: the numbers tell you how close each bound is, so use them to
          judge how far to jump.
        </p>
      </BaseModal>
    )
  }
  return (
    <BaseModal title="How to play" isOpen={isOpen} handleClose={handleClose}>
      <p className="text-sm text-gray-500 dark:text-gray-300">
        Guess the word in 6 tries. Every round is a different length, from 4 to
        7 letters: the number of boxes on the board tells you how long the word
        is. Any English word counts as a guess, not just animals. After each
        guess, the color of the tiles will change to show how close your guess
        was to the answer.
      </p>

      <div className="mb-1 mt-4 flex justify-center">
        <Cell
          isRevealing={true}
          isCompleted={true}
          value="T"
          status="correct"
        />
        <Cell value="I" isCompleted={true} />
        <Cell value="G" isCompleted={true} />
        <Cell value="E" isCompleted={true} />
        <Cell value="R" isCompleted={true} />
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-300">
        The letter T is in the word and in the correct spot.
      </p>

      <div className="mb-1 mt-4 flex justify-center">
        <Cell value="M" isCompleted={true} />
        <Cell value="O" isCompleted={true} />
        <Cell value="O" isCompleted={true} />
        <Cell
          isRevealing={true}
          isCompleted={true}
          value="S"
          status="present"
        />
        <Cell value="E" isCompleted={true} />
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-300">
        The letter S is in the word but in the wrong spot.
      </p>

      <div className="mb-1 mt-4 flex justify-center">
        <Cell value="L" isCompleted={true} />
        <Cell value="I" isCompleted={true} />
        <Cell value="O" isCompleted={true} />
        <Cell isRevealing={true} isCompleted={true} value="N" status="absent" />
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-300">
        The letter N is not in the word in any spot.
      </p>
    </BaseModal>
  )
}
