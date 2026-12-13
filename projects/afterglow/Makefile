# © 2026 AIB Inc. https://www.aib.vote · GPL-3.0-only
CXX = clang++
CXXFLAGS = -O3 -std=c++17 -fobjc-arc -Wall -Wextra
out/render: renderer/render.mm renderer/world.hpp renderer/light.metal
	mkdir -p out
	$(CXX) $(CXXFLAGS) renderer/render.mm -framework Foundation -framework Metal -o $@

public/valley.bin: renderer/web-assets.cpp renderer/world.hpp
	mkdir -p out public
	$(CXX) -O3 -std=c++17 -Wall -Wextra renderer/web-assets.cpp -o out/web-assets
	out/web-assets
