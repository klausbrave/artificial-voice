import vork;
struct Inputs {}

// Angular half-widths define each rectangular softbox as seen from the exhibit.
float softbox(float3 ray, float3 centre, float2 halfSize) {
    float3 forward = normalize(centre);
    float z = dot(ray, forward);
    if (z <= 0.0) return 0.0;
    float3 right = normalize(cross(float3(0, 1, 0), forward));
    float3 up = cross(forward, right);
    float2 edge = abs(float2(dot(ray, right), dot(ray, up)) / z) - halfSize;
    return 1.0 - smoothstep(-0.045, 0.045, max(edge.x, edge.y));
}
float3 environment(EnvironmentContext ctx, Inputs inputs) {
    float3 d = normalize(ctx.direction);
    float3 room = lerp(float3(0.10, 0.084, 0.067), float3(0.37, 0.40, 0.43), smoothstep(-0.36, 0.82, d.y));
    room += float3(5.4, 4.9, 4.1) * softbox(d, float3(-1, 1.0, 0.85), float2(0.65, 0.42));
    room += float3(2.0, 2.35, 2.65) * softbox(d, float3(1.0, 0.4, 0.18), float2(0.21, 0.85));
    room += float3(3.0, 2.85, 2.45) * softbox(d, float3(0.1, 0.8, -1), float2(0.85, 0.17));
    return room;
}
