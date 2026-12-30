import type { Metadata } from "next";
import { AdminTutorialVideos } from "../../../components/admin-tutorial-videos";

export const metadata: Metadata = {
  title: "Tutorial videos | WorkBit Admin",
};

export default function AdminTutorialVideosPage() {
  return <AdminTutorialVideos />;
}
