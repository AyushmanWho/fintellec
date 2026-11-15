# Fintellec — Financial Decision Intelligence Network

> **"Every rupee has a place to go."**  
> An AI-native financial decision intelligence platform exploring how purchases, payments, and business commitments affect future finances with interactive scenarios for students, professionals, and small business owners.

---

## 🚀 Overview

Fintellec replaces judgmental spending warnings and open-ended chatbot interfaces with **structured, dynamic graphical models**. Users can evaluate discretionary purchases, compare upfront payments vs. multi-month EMIs, and understand real-time trade-offs against long-term goals and safety buffers.

---

## 🛠 Tech Stack

- **Framework**: [React 19](https://react.dev/) + [React DOM 19](https://react.dev/)
- **Build Tooling**: [Vite 8](https://vitejs.dev/) + TypeScript
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **3D Visualization**: [Three.js](https://threejs.org/) + [@react-three/fiber](https://docs.pmnd.rs/react-three-fiber) + [@react-three/drei](https://github.com/pmndrs/drei)
- **Motion & Transitions**: [GSAP 3](https://greensock.com/gsap/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Routing**: [React Router 7](https://reactrouter.com/)

---

## 📂 Project Structure

```text
├── .figma/             # Figma Make configuration & site metadata
├── public/             # Static assets, 3D HDR environment maps, and brand marks
├── src/
│   ├── app/            # Main application layout, navigation, and router
│   ├── components/     # 3D Coin scene and SVG relief graphics
│   ├── motion/         # GSAP cinematic camera choreography & transition providers
│   ├── pages/          # Home, Student, Business, Product, How-It-Works, and Legal pages
│   ├── story/          # Interactive student story worlds and scroll journey
│   ├── world/          # Living financial world state and 3D simulation scenes
│   ├── main.tsx        # React entrypoint
│   └── index.css       # Global styles & Tailwind v4 imports
├── index.html          # HTML shell
├── vite.config.ts      # Vite configuration with Tailwind and Figma Make plugins
└── package.json        # Dependencies and scripts
```

---

## 💻 Getting Started Locally

### Prerequisites
- [Node.js](https://nodejs.org/) (v20+ or v24 recommended)
- [pnpm](https://pnpm.io/) (v10+ or v12)

### Installation

```bash
# Clone the repository
git clone https://github.com/AyushmanWho/fintellec.git
cd fintellec

# Install dependencies
pnpm install

# Start development server
pnpm dev
```

The app will be running at `http://localhost:8443/`.

---

## 🧭 Routes & Key Experiences

- `/` — **Homepage & 3D Journey**: Interactive 3D Rupee coin journey and cinematic transitions.
- `/student` — **Student Experience**: Discretionary purchase and multi-goal collision simulator.
- `/business` — **Sole Proprietor Dashboard**: Fixed Commitment Ratio (FCR), cash runway stress-testing, and workload unit conversion.
- `/product` — **Product Overview**: Deep-dive into predictive financial intelligence.
- `/how-it-works` — **How It Works**: 3-step decision flow walkthrough.

---

## 📄 License

Private / All rights reserved.
