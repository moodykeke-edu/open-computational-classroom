import Init

/- 兰顿蚂蚁 · 在 Lean 4 中实验与证明
   先读每一关的题目，遮住 by 之后的答案。改一个条件，观察目标怎样变。
   坐标系向右为东、向上为北。true 表示黑格，false 表示白格。 -/

namespace OCC.Ant

inductive Dir where
  | north | east | south | west
  deriving DecidableEq, Repr

open Dir

def right : Dir → Dir
  | north => east
  | east => south
  | south => west
  | west => north

def left : Dir → Dir
  | north => west
  | west => south
  | south => east
  | east => north

def turn (black : Bool) (d : Dir) : Dir :=
  if black then left d else right d

-- 第一关。朝西时遇黑格会去哪？把 true 换成 false，再改正等式右端。
theorem blackWest : turn true west = south := by
  rfl

theorem whiteWest : turn false west = north := by
  rfl

-- 第二关。翻两次能否恢复？cases 把“任意颜色”分成两种情形。
theorem flipTwice (c : Bool) : (!(!c)) = c := by
  cases c <;> rfl

-- 第三关。无论原来朝哪儿，只改脚下颜色，两种结果总是不同吗？
theorem differentTurns (d : Dir) : turn true d ≠ turn false d := by
  cases d <;> decide

abbrev Point := Int × Int
abbrev Board := Point → Bool

structure State where
  pos : Point
  dir : Dir
  board : Board

def move (d : Dir) (p : Point) : Point :=
  match d with
  | north => (p.1, p.2 + 1)
  | east => (p.1 + 1, p.2)
  | south => (p.1, p.2 - 1)
  | west => (p.1 - 1, p.2)

def toggle (b : Board) (p : Point) : Board :=
  fun q => if q = p then !(b q) else b q

def step (s : State) : State :=
  let d := turn (s.board s.pos) s.dir
  ⟨move d s.pos, d, toggle s.board s.pos⟩

def blank : State := ⟨(0, 0), north, fun _ => false⟩
def four := step (step (step (step blank)))
def pose (s : State) := (s.pos, s.dir)

-- 第四关。第 4 步回到原位，同一朝向。第 5 步还会向东吗？
#eval pose four
#eval pose (step four)

theorem samePose : pose blank = pose four := by
  rfl

theorem differentNext : (step blank).dir ≠ (step four).dir := by
  decide

-- 第五关。给“相同位置和朝向足以预测下一次转向”提供一对反例。
theorem poseIsInsufficient :
    ¬ (∀ s t : State, pose s = pose t → (step s).dir = (step t).dir) := by
  intro claim
  exact differentNext (claim blank four samePose)

-- 挑战。给你完整的当前状态，你能单步倒退吗？
def retreat (d : Dir) (p : Point) := move (right (right d)) p

theorem retreatMove (d : Dir) (p : Point) : retreat d (move d p) = p := by
  cases d <;> simp [retreat, right, move]

theorem restoreBoard (b : Board) (p : Point) : toggle (toggle b p) p = b := by
  funext q
  by_cases h : q = p
  · simp only [toggle, if_pos h, flipTwice]
  · simp only [toggle, if_neg h]

def unturn (black : Bool) (d : Dir) : Dir :=
  if black then right d else left d

theorem unturnTurn (c : Bool) (d : Dir) : unturn c (turn c d) = d := by
  cases c <;> cases d <;> rfl

def undo (s : State) : State :=
  let p := retreat s.dir s.pos
  let b := toggle s.board p
  ⟨p, unturn (b p) s.dir, b⟩

theorem undoStep (s : State) : undo (step s) = s := by
  cases s
  simp only [undo, step, retreatMove, restoreBoard, unturnTurn]

#print axioms blackWest
#print axioms whiteWest
#print axioms flipTwice
#print axioms differentTurns
#print axioms samePose
#print axioms differentNext
#print axioms poseIsInsufficient
#print axioms retreatMove
#print axioms restoreBoard
#print axioms unturnTurn
#print axioms undoStep

end OCC.Ant
