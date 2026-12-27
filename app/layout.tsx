import "./globals.css";
import type { Metadata } from "next";
import Nav from "@/components/Nav";

export const metadata: Metadata = {
  title: "Fearless Draft Room",
  description: "Opponent draft scouting and a Fearless-aware draft organizer for League of Legends coaching staff.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main>{children}</main>
        <footer>
          Fan-made hackathon project, not endorsed by Cloud9 or Riot Games. Match data: official esports data from GRID (aggregates only). League of
          Legends is a trademark of Riot Games, Inc.
        </footer>
      </body>
    </html>
  );
}
