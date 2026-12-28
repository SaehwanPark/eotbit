// A curved cloud layer in kilometres. Positive Y is up. The old road
// points north (-Z). The break in the overcast is east of that axis.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace wind {
struct V {
  float x, y, z;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator*(float d) const { return {x * d, y * d, z * d}; }
  V operator*(V b) const { return {x * b.x, y * b.y, z * b.z}; }
};

inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V unit(V p) { return p * (1.f / std::sqrt(dot(p, p))); }
inline float smooth(float v) { return v * v * (3 - 2 * v); }
inline float saturate(float v) { return std::clamp(v, 0.f, 1.f); }
inline float ease(float l, float h, float v) { return smooth(saturate((v - l) / (h - l))); }
inline float mix(float a, float b, float k) { return a + (b - a) * k; }
inline float square(float x) { return x * x; }

class Air {
  static constexpr int size = 64;
  std::array<float, size * size * size> field;
  float sample(int x, int y, int z) const {
    return field[(x & 63) | ((y & 63) << 6) | ((z & 63) << 12)];
  }

 public:
  Air() {
    uint32_t s = 60157;
    for (float& v : field) {
      s = 1664525 * s + 1013904223;
      v = float(s >> 8) / 8388608.f - 1.f;
    }
  }

  float noise(V p) const {
    const int x = int(std::floor(p.x)), y = int(std::floor(p.y)), z = int(std::floor(p.z));
    const float u = smooth(p.x - x), v = smooth(p.y - y), w = smooth(p.z - z);
    auto strip = [&](int j, int k) {
      return mix(sample(x, j, k), sample(x + 1, j, k), u);
    };
    return mix(mix(strip(y, z), strip(y + 1, z), v),
               mix(strip(y, z + 1), strip(y + 1, z + 1), v), w);
  }

  static V turn(V p) {
    return {1.62f * p.x - 1.215f * p.y, 0.972f * p.x + 1.296f * p.y + 1.215f * p.z,
            -0.729f * p.x - 0.972f * p.y + 1.62f * p.z};
  }

  // A low shelf of dark middle cloud, thinned unevenly over the sun.
  // Preserve clumps and smaller scallops under the flat base.
  float density(V p, bool light = false) const {
    const float h = p.y + (p.x * p.x + p.z * p.z) * 0.018f;
    if (h <= 0.64f || h >= 1.65f) return 0;
    const float fade = ease(0.64f, 1.04f, h) * ease(1.65f, 1.16f, h);
    const float d = square((p.x + 0.413f * p.z) * 2.28f) + square((p.z + 4.46f) * 0.88f);
    const float lane = std::exp(-0.5f * d);
    V q = {p.x * 1.86f, h * 3.1f - .655f * p.x, p.z * 1.47f};
    q = q + V{7.58f, 12.6f, 30.88f};
    const float swell = noise(q * 1.42f);
    q = q + V{swell * .269f, swell * .496f, swell * .307f};
    float c = 0.161f + 0.391f * noise(q) - 0.332f * lane - 0.637f * (1.f - fade);
    q = turn(q);
    c += 0.308f * noise(q);
    if (c < -0.44f) return 0;
    float power = 0.283f;
    for (int i = 0; i < (light ? 3 : 6); ++i) {
      q = turn(q);
      const float billow = noise(q);
      c += power * (0.314f - std::abs(billow));
      power *= 0.669f;
    }
    return ease(-.035f, .156f, c) * fade;
  }

  float occlusion(V p, V sun) const {
    float depth = 0.f;
    // Quadrature along the incident light, with more samples at the edge.
    float step = 0.037f;
    for (int i = 0; i < 7; ++i) {
      p = p + sun * step;
      depth += density(p, true) * step;
      step *= 1.63f;
    }
    return depth;
  }
};

constexpr float pi = 3.14159265f;
inline float radius(float h, V v) {
  float k = .018f * (v.x * v.x + v.z * v.z);
  return 2.f * h / (v.y + std::sqrt(v.y * v.y + 4 * h * k));
}

inline V radiance(const Air& air, V dir, float jitter) {
  const V sun = unit({0.447f, 0.127f, -1.f});
  const float angle = std::max(0.f, 1.f - dot(sun, dir));
  const float glow = std::exp(-angle * 30);
  const float edge = std::exp(-angle * 285);
  const float disc = std::exp(-angle * 3600);
  const float fog = std::exp(-std::max(0.f, dir.y) * 10.5f);
  const V sky = V{.216f, .314f, .421f} + V{.18f, .19f, .2f} * fog +
                V{.86f, .946f, 1.f} * (0.42f * glow + edge * 1.49f + 11.f * disc);
  const V horizon = V{.278f, .355f, .409f} + V{.193f, .207f, .226f} * glow;
  const float veil = ease(-.042f, .065f, dir.y);
  if (veil <= 0.f) return horizon;
  const float end = radius(1.65f, dir);
  float t = radius(.64f, dir);
  const float dt = (end - t) / 88;
  float trans = 1.f;
  V sum{};
  for (t += dt * jitter; t < end && trans > .004f; t += dt) {
    const V p = dir * t;
    const float d = air.density(p);
    if (d < 0.001f) continue;
    const float depth = air.occlusion(p, unit(sun + V{0, .464f, 0}));
    const float through = std::exp(-15.8f * depth);
    const float scatter = std::exp(-4.32f * depth);
    const float fluff = 1.0f - 0.63f * std::exp(-13.f * d);
    const float phase = 0.127f + glow * 0.168f + edge * .349f;
    const float bounce = .025f + .058f * scatter + .01f * fog;
    const V source = V{.525f, .798f, 1.203f} * bounce +
                     V{.796f, .913f, 1.f} * ((through + 0.48f * scatter) * phase * fluff);
    const float left = std::exp(-18.35f * d * dt);
    sum = sum + source * (trans * (1 - left));
    trans *= left;
  }
  sum = sum + sky * trans;
  const float clarity = veil * (.975f - .249f * fog);
  return sum * clarity + horizon * (1 - clarity);
}
}  // namespace wind
