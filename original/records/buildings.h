// What a building and a building plan have beyond every other object.
#pragma once
#include "land.h"

enum class BuildingModel : u8 { guard_tower = 4, guard_post = 17, vault = 18, prison = 19 };
constexpr int building_models = 20;

enum class BuildingState : u8 { finished = 2 };

#pragma pack(push, 1)

struct BuildingPart {
  u8 unknown_68[0x9c - 0x68];
  u16 building_flags;
  u8 unknown_9e[0xb3 - 0x9e];

  bool is_under_assault() const { return building_flags & 0x10; }
};
static_assert(sizeof(BuildingPart) == 0xb3 - 0x68 && offsetof(BuildingPart, building_flags) == 0x9c - 0x68);

struct BuildingPlanPart {
  PackedCell cell;
  ObjectId builders[20];
  ObjectId building;  // none until it stands
  u8 unknown_94[0xb3 - 0x94];
};
static_assert(sizeof(BuildingPlanPart) == 0xb3 - 0x68 && offsetof(BuildingPlanPart, building) == 0x92 - 0x68);

#pragma pack(pop)
