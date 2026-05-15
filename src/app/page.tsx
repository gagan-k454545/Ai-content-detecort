import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Features from "@/components/Features";
import FileUploadSection from "@/components/FileUploadSection";

export default function Home() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <Hero />
      <FileUploadSection />
      <Features />
    </main>
  );
}
