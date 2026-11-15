import {
  BusinessSection,
  DecisionSection,
  IntelligenceSection,
  StudentSection,
} from "./LivingFinancialWorld";
import { BusinessRunwayScene } from "./scenes/BusinessRunwayScene";
import { DecisionPathScene } from "./scenes/DecisionPathScene";
import { IntelligenceScene } from "./scenes/IntelligenceScene";
import { StudentAllocationScene } from "./scenes/StudentAllocationScene";
import { WorldCanvas } from "./WorldCanvas";
import { FinancialWorldProvider } from "./WorldState";

type ExperienceKind = "product" | "student" | "business" | "how";

const experiences = {
  product: { x: 14, Scene: IntelligenceScene, Section: IntelligenceSection },
  student: { x: 28, Scene: StudentAllocationScene, Section: StudentSection },
  business: { x: 42, Scene: BusinessRunwayScene, Section: BusinessSection },
  how: { x: 0, Scene: DecisionPathScene, Section: DecisionSection },
};

export default function FocusedExperience({ kind }: { kind: ExperienceKind }) {
  const { x, Scene, Section } = experiences[kind];
  return (
    <FinancialWorldProvider>
      <main className={`focused-experience focused-experience--${kind}`}>
        <WorldCanvas focusX={x}>
          <Scene />
        </WorldCanvas>
        <div className="focused-experience__content">
          <Section />
        </div>
      </main>
    </FinancialWorldProvider>
  );
}
