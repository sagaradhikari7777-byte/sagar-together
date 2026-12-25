import SwiftUI

/// Liquid Glass on iOS 26 and later, a blurred material before that, and a solid
/// surface for anyone who asks for less transparency or more contrast.
struct GlassSurface<S: Shape>: ViewModifier {
    let shape: S
    let tint: Color?
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast

    func body(content: Content) -> some View {
        if reduceTransparency || contrast == .increased {
            content
                .background(tint ?? Color(.secondarySystemGroupedBackground), in: shape)
                .overlay { shape.stroke(Color(.separator), lineWidth: 1) }
        } else if #available(iOS 26, *), !Self.showsFallback {
            content.glassEffect(.regular.tint(tint).interactive(), in: shape)
        } else if let tint {
            content.background(tint, in: shape)
        } else {
            content
                .background(.ultraThinMaterial, in: shape)
                .overlay { shape.stroke(.white.opacity(0.25), lineWidth: 0.5) }
                .shadow(color: .black.opacity(0.14), radius: 14, y: 6)
        }
    }

    /// Pass `-OlderGlass YES` in a debug build to see what iOS 17 to 25 show.
    private static var showsFallback: Bool {
        #if DEBUG
        UserDefaults.standard.bool(forKey: "OlderGlass")
        #else
        false
        #endif
    }
}

/// Lets neighbouring glass blend and be drawn together where iOS supports it.
struct GlassGroup<Content: View>: View {
    let spacing: CGFloat
    @ViewBuilder let content: Content

    var body: some View {
        if #available(iOS 26, *) { GlassEffectContainer(spacing: spacing) { content } } else { content }
    }
}

extension View {
    /// Apply after everything that sets the view's size and padding.
    func glass(in shape: some Shape, tint: Color? = nil) -> some View { modifier(GlassSurface(shape: shape, tint: tint)) }
}
