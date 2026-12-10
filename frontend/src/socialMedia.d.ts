export type SocialMediaKind = "image" | "video" | "audio";
export type SocialMediaContext = "post" | "story" | "chat";

export interface SocialMediaDescriptor {
  kind: SocialMediaKind;
  extension: string;
  contentType: string;
  maxBytes: number;
}

export function describeSocialMedia(
  file: Pick<File, "type" | "size">,
  context?: SocialMediaContext,
): SocialMediaDescriptor;

export function getVideoDurationSeconds(file: File): Promise<number>;
