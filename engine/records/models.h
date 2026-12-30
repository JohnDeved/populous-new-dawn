// How objects look: 3D objects, animations and morphs from one 3D object to another.
#pragma once
#include "records/basics.h"

/** What makes the pictures of a DrawType go on. */
enum class AnimationMode : u8 { still, sprites, person, model_sequence, morph };

enum class DrawKind : u8 { sprite = 1, model = 3, staged_model = 4, person = 10, debris = 12 };

/** Rows of `draw_types` that code asks for by number. */
enum class Drawing : u8 {
  sprite,
  model = 2,
  morphing_model = 4,
  hidden = 7,
  panel_figure = 9,
  staged_model,
  fading_halo = 40,
  reward_glow = 43,
};

#pragma pack(push, 1)

/** What every object has that is drawn as a 3D object. Buildings use the same places. */
struct DrawnModelPart {
  i32 draw_scale;  // with RenderFlag::own_scale
  i16 pitch;
  i16 roll;
  u8 held_frame;   // the morph stops there
  u8 morph_steps;  // of a one-off morph
  i16 morph_time;  // in quarters of a step
  u16 morph_from;
  u16 morph_to;
  u8 draw_stage;  // of construction or damage, 0 to 3
  u8 unknown_79[0xb3 - 0x79];
};
static_assert(sizeof(DrawnModelPart) == 0xb3 - 0x68);

struct DrawType {
  DrawKind kind;
  i8 frame_count;
  u8 hold;
  i8 step;
  AnimationMode mode;
  u8 person_type_1;
  u8 person_type_2;
  i8 palette;
  u8 restart;  // 1: begin with the first picture
  u16 render_flags;
};
static_assert(sizeof(DrawType) == 0xb);

struct Model {
  u16 flags;
  u16 facs_num;
  u16 pnts_num;
  i8 depth_bias;
  u8 morph_index;  // 255 none
  u32 f2;
  u32 scale;        // point * scale / 256
  void *facs0_ptr;  // its faces and points, with their ends
  void *facs0_ptr_end;
  void *pnts0_ptr;
  void *pnts0_ptr_end;
  i16 bounds_min[3];  // x, height, y
  i16 bounds_max[3];
  i8 shapes[4];  // row of `shapes` for each quarter turn
  u16 f11, f12, f13;
};
static_assert(sizeof(Model) == 0x36);

struct MorphLeg {
  u16 from, to;  // models
  u16 length;
  u16 first, last;  // steps
};
static_assert(sizeof(MorphLeg) == 0xa);

struct Morph {
  i32 model;  // that changes, -1 none
  i32 part_count;
  i32 keys[20];
  i32 lengths[20];
  MorphLeg parts[20];

  i32 steps() const { return parts[part_count - 1].last + 1; }
};
static_assert(sizeof(Morph) == 0x170);

struct ModelSequence {
  u8 models[8];
  i8 count;
  u8 unknown_9;
};
static_assert(sizeof(ModelSequence) == 0xa);

/** An animation of a person, seen from one side. */
struct AnimationDirection {
  u8 mirrored;
  u8 frame_count;
  u16 *frames;
};
static_assert(sizeof(AnimationDirection) == 0x6);

/** A tile on 3D objects that changes, such as a flame. */
struct TileAnimation {
  void *bl320_sprite_ptr;  // the tile's own picture
  u8 frames[12];
  u8 tile;
  i8 frame_count;
  u8 counter;
  u8 flags;  // 1: the list ends here
};
static_assert(sizeof(TileAnimation) == 0x14);

#pragma pack(pop)

constexpr int most_animation_numbers = 168;

extern "C" {
  extern DrawType draw_types[53];
  extern Model *models;                                      // by sprite
  extern Morph morphs[25];                                   // by the morph of an object
  extern ModelSequence model_sequences[24];                  // the same
  extern AnimationDirection *animation_directions;           // by sprite
  extern i16 person_animation_rows[276];                     // number of an animation, 9 columns by model. -1 none
  extern u16 person_animations[most_animation_numbers * 2];  // for each number the first sprite and the draw type
  extern TileAnimation tile_animations[25];
  extern u32 bl320_sprite_pointers[256];
  extern u32 bl320_sprite_bank_1[256], bl320_sprite_bank_2[256];
}
