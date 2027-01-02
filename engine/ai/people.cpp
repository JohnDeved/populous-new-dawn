// Which people a computer tribe takes for a task.
#include "ai/ai.h"

/** An entry of `selected_people`. */
struct Choice {
  u16 distance;  // 0xffff in an empty one
  ObjectId person;
};
constexpr i32 most_choices = 100;

// 004f8390
HOOKABLE u32 insert_by_distance(const Object *object, PackedCell place, u16 *list, i32 wanted, i32 count) {
  const HalfCell from = object->position.point().half_cell().corner(), to = unpacked(place);
  const i32 distance = distance_round(from.x, to.x) + distance_round(from.y, to.y);
  Choice *const choices = reinterpret_cast<Choice *>(list);
  for (i32 i = 0; i < wanted; i++) {
    if (distance >= choices[i].distance) continue;
    // The caller also counts those who fell out at the end. From the 102nd on the original writes behind the list,
    // and with a crowd that would go far
    if (count == most_choices || (has(SessionFlag2::crowd) && count > most_choices)) count = most_choices - 1;
    for (i32 to_fill = count; to_fill > i; to_fill--) choices[to_fill] = choices[to_fill - 1];
    choices[i].distance = distance;
    choices[i].person = object->id;
    return 1;
  }
  return 0;
}
