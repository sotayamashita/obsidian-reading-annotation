export interface AnnotationType {
	id: string;
	label: string;
	icon: string;
	color: string;
}

export const ANNOTATION_DIR = "annotation";

export const ANNOTATION_TYPES = [
	{ color: "#d3a72c", icon: "lightbulb", id: "surprise", label: "驚き" },
	{ color: "#cc709d", icon: "heart", id: "resonance", label: "共感" },
	{ color: "#508acd", icon: "help-circle", id: "question", label: "疑問" },
	{ color: "#d7803f", icon: "alert-triangle", id: "caution", label: "注意" },
	{ color: "#cc5964", icon: "star", id: "important", label: "重要" },
	{ color: "#83909e", icon: "pencil", id: "note", label: "メモ" },
] as const satisfies readonly AnnotationType[];

export const getAnnotationType = (
	id: string,
	types: readonly AnnotationType[] = ANNOTATION_TYPES
): AnnotationType | undefined => types.find((type) => type.id === id);

// WCAG relative luminance chooses the higher-contrast foreground for a solid badge.
export const badgeTextColor = (color: string): string => {
	const linear = (start: number) => {
		const channel = Number.parseInt(color.slice(start, start + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	};
	const luminance = 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
	return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? "#000000" : "#ffffff";
};

export const isAnnotationPath = (path: string, directory = ANNOTATION_DIR): boolean =>
	path.startsWith(`${directory}/`);
