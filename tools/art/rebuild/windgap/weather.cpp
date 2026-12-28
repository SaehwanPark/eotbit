// Bake an original 360-degree radiance map. The first row is the zenith.
// The break over the pass is at azimuth +24 degrees, elevation +6.6.
#include "cloud.hpp"
#include <atomic>
#include <fstream>
#include <iostream>
#include <thread>
#include <vector>

using namespace wind;
constexpr int width = 6144, height = 1664;
const Air air;

// Each channel stores sqrt(L / (.87 + L)). This keeps the bright parts
// of the opening in the reflection, even when the sky itself reads white.
uint8_t encode(float l) {
  return uint8_t(std::round(255 * std::sqrt(l / (.87f + l))));
}

int main(int argc, char** argv) {
  if (argc != 2) return 1;
  std::ofstream file(argv[1], std::ios::binary);
  if (!file) return 2;
  std::vector<uint8_t> picture(width * height * 3);
  std::atomic<int> jobs{0};
  std::vector<std::thread> workers;
  for (unsigned k = 0; k < 8; ++k) {
    workers.emplace_back([&] {
      int row;
      while ((row = jobs++) < height) {
        const int j = height - row - 1;
        const float altitude = pi * .5f - 1.71f * (j + .5f) / height;
        const float y = std::sin(altitude), r = std::cos(altitude);
        for (int i = 0; i < width; ++i) {
          const float az = 2 * pi * ((i + .5f) / width - .5f);
          const V dir{r * std::sin(az), y, -r * std::cos(az)};
          const float random = std::fmod(52.982f * std::fmod(i * .06711056f + j * .00583715f, 1.f), 1.f);
          // The shallow view across the underside needs the extra samples.
          // Cross this band gradually, so its edge never reads as a seam.
          const float weight = ease(0.47f, 0.25f, y) * ease(-.1f, .55f, -dir.z);
          V light = radiance(air, dir, random);
          if (weight > 0.f) {
            const V first = light;
            for (int n = 1; n < 5; ++n) {
              light = light + radiance(air, dir, std::fmod(random + n * 0.2f, 1.f));
            }
            light = first * (1 - weight) + light * (0.2f * weight);
          }
          auto pixel = &picture[(j * width + i) * 3];
          pixel[0] = encode(light.x);
          pixel[1] = encode(light.y);
          pixel[2] = encode(light.z);
        }
      }
    });
  }
  for (auto& worker : workers) worker.join();
  file << "P6\n" << width << ' ' << height << "\n255\n";
  file.write(reinterpret_cast<const char*>(picture.data()), picture.size());
  if (!file) return 3;
  std::cout << "Encoded " << argv[1] << '\n';
}
