#include "help.h"

SMALL T_object *living(uint16_t id)
{
  T_object *object = id ? object_by_id[id] : 0;
  return object && !(object->flags2 & 1) && object->class ? object : 0;
}

SMALL int topic_of_object(const T_object *object)
{
  switch (object->class) {
  case 1: return help_topics_of_people[object->model];
  case 2: return help_topics_of_buildings[object->model];
  case 4: return unit_type_array_vehicle[object->model].flags & 1 ? 994 : 993;
  case 5:
    if ((object->model >= 1 && object->model <= 6) || object->model == 11) return 986;  // trees, logs
    if (object->model == 9) {
      int kind = object->field_0x97;
      return kind == 1 ? 1070 : kind == 2 ? 989 : kind == 4 ? 991 : -1;
    }
  }
  return -1;
}

SMALL int topic_of_cell(void)
{
  const T_cell *cell = &game_state.cells[(target_cell_y >> 1) * 128 + (target_cell_x >> 1)];
  const T_object *building = cell->flags & 0x200 ? living(cell->building & 0x3ff) : 0;
  if (building) return topic_of_object(building);
  if (cell->flags & 0x10000) return 988;  // reincarnation site
  return terrain_categories[cell->category & 15].kind & 1 ? -1 : 987;  // water
}

// 0045ed10
/* Topic for the thing under the pointer */
void choose_help_topic(void)
{
  int topic = -1;
  T_object *object;
  if (pointer_on_hud()) {
    if ((int16_t)hud_button_under_pointer > 0) {
      topic = (int16_t)buttons[hud_button_under_pointer].help_topic;
      if (!topic) topic = HUD_TOPIC;
    }
  } else if ((object = living(hovered_person)) || (object = living(hovered_model))) {
    topic = topic_of_object(object);
  } else if (pointer_target_flags & 1) {
    topic = topic_of_cell();
  }
  if (topic < 0) return;
  show_topic(topic);
  play_sound(0, 0x6a, 0x801);
}
