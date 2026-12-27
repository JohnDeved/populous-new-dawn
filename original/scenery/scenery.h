#pragma once
#include "records/objects.h"

extern "C" {
  /** Whether carriers can still take some of this tree or log. */
  bool wood_is_free(const Object *wood);
  void init_scenery(Object *scenery);
  void init_scenery_state(Object *scenery);
  void step_scenery(Object *scenery);
  /** Remove it. A Stone Head that stands alone sinks first. */
  void remove_scenery(Object *scenery);
  void set_scenery_model(Object *scenery, u8 draw_type, u16 sprite);
  /** Where people pray: one cell from the middle of a Head's cell. */
  void worship_approach_point(const Object *head, Position *point);
}
