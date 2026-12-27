// Searches for wood around the entrance of a building.
#pragma once
#include "land.h"

#pragma pack(push, 1)

enum class CandidateFlag : u8 { used = 0x1, checked = 0x2, no_route = 0x4, sort_again = 0x8 };

/** A block of 2 x 2 cells with wood. Each search has a list of them, the nearest first. */
struct TimberCandidate {
  PackedCell cell;
  i16 cost;  // an estimate, after the check the length of the route
  u8 flags;
  u8 unknown_5;
  TimberCandidate *previous;
  TimberCandidate *next;

  bool has(CandidateFlag flag) const { return flags & u8(flag); }
  void set(CandidateFlag flag) { flags |= u8(flag); }
  void clear(CandidateFlag flag) { flags &= ~u8(flag); }
};
static_assert(sizeof(TimberCandidate) == 0xe && offsetof(TimberCandidate, previous) == 0x6);

enum class TimberFlag : u8 {
  used = 0x1,
  expanding = 0x2,  // still looks for wood
  to_delete = 0x8,
  has_wood = 0x10,
  has_wood_outside = 0x20,  // away from the entrance
};

struct TimberSearch {
  i8 step;  // rings done, see timber_search_rings
  i8 steps;
  TribeId tribe;
  u8 flags;
  PackedCell cell;  // the entrance
  u16 start_angle;
  i16 candidate_count;
  i16 unchecked_count;
  i16 turns_since_query;
  i16 idle_turns;
  ObjectId person;  // whose way is measured
  u8 unknown_12[0x14 - 0x12];
  TimberCandidate *first;

  bool has(TimberFlag flag) const { return flags & u8(flag); }
  void set(TimberFlag flag) { flags |= u8(flag); }
  void clear(TimberFlag flag) { flags &= ~u8(flag); }
};
static_assert(sizeof(TimberSearch) == 0x18 && offsetof(TimberSearch, first) == 0x14);

#pragma pack(pop)

/** First and last ring of cells for a step of the search. */
struct TimberRings {
  i8 first, last;
};

extern "C" {
  extern const TimberRings timber_search_rings[5];
}
