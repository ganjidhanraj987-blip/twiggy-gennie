export type ImageAssetCategory =
  | "branding"
  | "hero"
  | "food"
  | "restaurant"
  | "avatar"
  | "illustration";

export type ImageSourceKind =
  | "curated_local"
  | "unsplash_verified"
  | "custom_svg"
  | "original_photography";

export type ImageApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ImageAssetRecord {
  id: string;
  assetKey: string;
  category: ImageAssetCategory;
  cuisineTag?: string;
  dishKeywords?: readonly string[];
  storageUrl: string;
  mimeType: "image/webp" | "image/jpeg" | "image/png" | "image/svg+xml";
  width: number;
  height: number;
  altText: string;
  source: ImageSourceKind;
  sourceUrl: string | null;
  photographer: string;
  licenseReference: string;
  attribution: string;
  approvalStatus: ImageApprovalStatus;
  isRepresentativePhotography: boolean;
}

export interface VerifiedUnsplashAttribution {
  id: string;
  cuisine: string;
  subject: string;
  unsplashPhotoPageUrl: string;
  photographer: string;
  license: "Unsplash License";
  mappedLocalAssetKey: string;
}

export interface ResolvedFoodVisual {
  assetKey: string;
  src: string;
  fallbackSrc: string;
  blurDataURL: string;
  width: number;
  height: number;
  altText: string;
  attribution: string;
  source: ImageSourceKind;
  licenseReference: string;
  isRepresentativePhotography: boolean;
  representativeCaption: string;
}
