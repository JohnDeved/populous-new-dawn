#include "flights.h"

#define EACH_SPARKLE(s, flight, count) for (T_sparkle *s = (flight)->sparkles; s < &(flight)->sparkles[count]; s++)

SMALL int sparkle_count(const T_mana_flight *flight)
{
  return flight->count == 0 || flight->count > 200 ? 200 : flight->count;
}

// A sparkle at the start, any way or roughly along a heading
SMALL void new_sparkle(const T_mana_flight *flight, T_sparkle *s, int heading)
{
  int around = heading < 0;
  int small = (cosmetic() & 15) == 1;
  s->place[0] = flight->x;
  s->place[1] = flight->y;
  s->speed = cosmetic() % (around ? 14 : 30) + 14;
  uint32_t random = cosmetic();
  s->heading = around ? random & 0x7ff : (random & 0x1ff) + heading - 0x100 & 0x7ff;
  int turn = around ? 45 : 68;
  s->turn = cosmetic() % turn + turn;
  s->drag = cosmetic() % 40 + 20;
  s->picture = small ? 0x508 : 0x50e;
  s->frames = 6;
  s->frame = cosmetic() % 6;
  s->colour = reward_sparkles.colour;
  if (s->colour > 99) s->colour = tribe_palette[cosmetic() & 3][3] - 2;
}

SMALL int near(const T_sparkle *s, const int16_t *goal)
{
  int x = goal[0] - s->place[0], y = goal[1] - s->place[1];
  return x > -9 && x < 9 && y > -9 && y < 9;
}

// Into the button: sparkles near it vanish. True: none is left
SMALL int vanish_near_point(T_mana_flight *flight, int count, int turn_from)
{
  int all_gone = 1;
  flight->speed_most = 100;
  flight->thrust = flight->frames * 3 + 2;
  flight->turn_most = flight->frames * 26 + turn_from;
  EACH_SPARKLE (s, flight, count) {
    if (!s->picture) continue;
    s->turn = flight->turn_most;
    if (near(s, flight->point)) s->picture = 0;
    else all_gone = 0;
  }
  return all_gone;
}

SMALL void give_mana(const T_mana_flight *flight)
{
  if (session_flags & NETWORK) return;
  T_object *reward = waiting_reward(flight->reward);
  if (reward && REWARD_TIMER(reward)) REWARD_TIMER(reward) = 1;
  game_state.tribes[player_tribe].mana_release_delay = 0;
}

SMALL void end_arrival(T_mana_flight *flight)
{
  flight->next_step = 1;
  demo_panel_frames = 4;
  show_arrival(flight->point, 4);
  stop_object_sound(0x72, 0);
  stop_object_sound(0xd0, 0);
  stop_object_sound(0xd1, 0);
}

// Steer all sparkles to a point. Those that look away from it lose speed
SMALL void steer(T_mana_flight *flight, int count, const int16_t *goal)
{
  EACH_SPARKLE (s, flight, count) {
    if (!s->picture) continue;
    int away = heading_to(goal, s->place), change = 66;
    if (s->speed >= 12) change = angle_distance(away, s->heading) < 0x200 ? 64 - flight->thrust : 64 + flight->thrust;
    s->speed = s->speed * change / 64;
    if (s->speed < 12) s->speed = 12;
    if (s->speed > flight->speed_most) s->speed = flight->speed_most;
    s->heading = turn_toward_point(s->place, goal, s->heading, s->turn);
  }
}

// The swarm swings from side to side in the middle of the screen
SMALL void sway(T_mana_flight *flight, int leaves)
{
  int most = (int16_t)(vconfig_struct_0088f004.view_width / 8);
  if (leaves) {
    flight->sway += 8;
  } else {
    flight->sway += flight->sway_direction * 8;
    if (flight->sway_direction < 1) {
      if (flight->sway < -most) {
        flight->sway_direction = 1;
        flight->sway = -most;
      }
    } else if (flight->sway > most) {
      flight->sway_direction = -1;
      flight->sway = most;
    }
  }
  flight->point[0] = flight->sway + middle_x();
  flight->point[1] = middle_y();
}

SMALL void leave_trail(T_mana_flight *flight, int count, int stands)
{
  T_sparkle_trail *trail = &flight->trails[flight->trail];
  flight->trail = flight->trail + 1 & 3;
  trail->stands = stands;
  trail->age = 0;
  trail->count = 0;
  EACH_SPARKLE (s, flight, count)
    if (s->picture)
      trail->points[trail->count++] = (T_trail_point){{s->place[0], s->place[1]}, s->heading, s->speed / 2};
}

SMALL void move_sparkles(T_mana_flight *flight, int count, int straight)
{
  EACH_SPARKLE (s, flight, count) {
    if (!s->picture) continue;
    int speed = s->speed, heading = (uint16_t)s->heading;
    if (straight) {
      int direct = heading_to(s->place, flight->point);
      if (angle_distance(heading, direct) < 0x138) {
        int left = calc_squared_distance_toroidal((T_position *)s->place, (T_position *)flight->point);
        if (left < speed * speed) {
          speed = (int16_t)isqrt(left);
          heading = direct;
        }
      }
    }
    move_by_angle((T_position *)s->place, heading, speed);
  }
}

// The colours of the tribe that gets the mana spread through the swarm
SMALL void change_colours(T_mana_flight *flight, int count)
{
  if (flight->colour_change >= flight->colour_changes) return;
  const T_colour_change *change = &flight->colours[flight->colour_change];
  if (change->from == flight->colour_frames) flight->colouring = 1;
  flight->colour_frames++;
  if (!flight->colouring) return;
  int left = count / change->frames;
  EACH_SPARKLE (s, flight, count) {
    if (left <= 0) break;
    if (s->picture && s->colour != change->colour) {
      s->colour = change->colour;
      left--;
    }
  }
  if (change->frames + change->from == flight->colour_frames) {
    flight->colouring = 0;
    flight->colour_change++;
  }
}

SMALL void fade_trails(T_mana_flight *flight)
{
  for (int i = 0; i < 3; i++) {
    T_sparkle_trail *trail = &flight->trails[flight->trail + i & 3];
    trail->age++;
    if (trail->stands) continue;
    for (T_trail_point *point = trail->points; point < &trail->points[trail->count]; point++) {
      move_by_angle((T_position *)point->place, point->heading, point->speed);
      point->speed = point->speed * 6 / 16;
    }
  }
}

// 00482290
/* Fly a mana reward to the panel and set the reward's countdown to 1. Also the sparkles of other
   rewards and of mana between tribes. True: it is over */
int step_mana_reward_flight(T_mana_flight *flight)
{
  int first = 0, leaves = 0, straight = 0, count = sparkle_count(flight);
  int16_t middle[2] = {middle_x(), middle_y()};
  const int16_t *goal = 0;
  if (flight->next_step) {
    if (flight->step == 0) {
      int most = (int16_t)(vconfig_struct_0088f004.view_width / 8);
      if (flight->light) start_reward_light(flight->light, middle[0], middle[1]);
      flight->sway = cosmetic() % (uint32_t)(int16_t)(most * 2) - most;
    }
    first = 1;
    flight->next_step = 0;
    flight->frames = 0;
    flight->speed_most = 28;
    flight->thrust = 12;
    if (++flight->step >= flight->steps) return 1;
  }
  if (session_flags & PAUSED) goto pictures;

  const T_flight_step *step = &flight->plan[flight->step];
  int kind = step->kind, length = step->frames, over = flight->frames >= length;
  switch (kind) {
  case 1:  // burst
    EACH_SPARKLE (s, flight, count) new_sparkle(flight, s, -1);
    over = 1;
    break;
  case 2:
    EACH_SPARKLE (s, flight, count) {
      s->speed = s->drag * s->speed / 64;
      if (s->speed < 12) s->speed = 12;
    }
    break;
  case 3:
    goal = flight->point;
    break;
  case 4:
    if (first) flight->sway = 0;
    leaves = 1;
    goal = flight->point;
    over = (int16_t)(vconfig_struct_0088f004.view_width / 8) * 5 / 2 < flight->sway;
    break;
  case 5:  // a reward arrives at its button
    if (first) {
      show_panel();
      show_spells_tab();
      play_sliding(0x72);
    }
    goal = flight->point;
    straight = 1;
    over |= vanish_near_point(flight, count, 11);
    if (flight->frames == 4) show_arrival(goal, 100);
    if (flight->frames == 10) {
      if (flight->light) {
        reward_light.next_step = 1;
        reward_light.step = 2;
      }
      start_arrival_light(goal[0], goal[1]);
      give_mana(flight);
    }
    if (over) end_arrival(flight);
    break;
  case 6: {  // one after the other
    int new_ones = count / length, heading = heading_to(&flight->x, flight->point);
    if (first) {
      start_arrival_light(flight->x, flight->y);
      show_arrival(&flight->x, 100);
    }
    EACH_SPARKLE (s, flight, count) {
      if (new_ones <= 0) break;
      if (s->picture) continue;
      new_ones--;
      new_sparkle(flight, s, heading);
    }
    break;
  }
  case 7: {
    int heading = heading_to(&flight->x, flight->point);
    EACH_SPARKLE (s, flight, count) new_sparkle(flight, s, heading);
    break;
  }
  case 8: {  // go out
    int less = count / length;
    EACH_SPARKLE (s, flight, count) {
      if (less <= 0) break;
      if (!s->picture) continue;
      s->picture = 0;
      less--;
    }
    break;
  }
  case 9:
    goal = middle;
    break;
  case 10:  // mana arrives at the icon of another tribe
    goal = flight->point;
    straight = 1;
    over |= vanish_near_point(flight, count, 91);
    if (flight->frames == 4) show_arrival(goal, 100);
    if (flight->frames == 10) start_arrival_light(goal[0], goal[1]);
    if (over) end_arrival(flight);
  }
  if (over) flight->next_step = 1;
  if (goal) steer(flight, count, goal);
  flight->frames++;
  if (--flight->sway_frames < 1) {
    flight->sway_frames = (cosmetic() & 15) + 16;
    if (flight->sway_frames & 1) flight->sway_direction = -flight->sway_direction;
  }
  if (kind == 5 || kind == 10) {
    flight->point[0] = flight->target[0];
    flight->point[1] = flight->target[1];
  } else {
    sway(flight, leaves);
  }
  leave_trail(flight, count, straight);
  move_sparkles(flight, count, straight);
  change_colours(flight, count);
  fade_trails(flight);

pictures:
  EACH_SPARKLE (s, flight, count)
    if (s->picture && ++s->frame >= s->frames) s->frame = 0;
  return 0;
}
