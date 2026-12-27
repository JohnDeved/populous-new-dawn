#include "../original.h"

// 004db980
/* Angel of Death: fly, choose a target and strike */

char step_angel(T_person *person)

{
  short *psVar1;
  byte *pbVar2;
  byte kind;
  undefined2 uVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  undefined2 uVar8;
  undefined2 uVar9;
  undefined2 uVar10;
  bool flag;
  bool on_tower;
  bool in_building;
  bool may_follow;
  bool may_die;
  bool holding;
  bool struck;
  undefined1 uVar18;
  char cVar20;
  byte step;
  ushort uVar22;
  short sVar23;
  T_person *found;
  undefined4 uVar25;
  int iVar26;
  uint mixed;
  T_object *object;
  int iVar29;
  ushort *puVar32;
  uint uVar33;
  byte enemy;
  T_person *target;
  T_object *poVar36;
  ushort uVar37;
  bool prey_is_angel;
  bool breathing;
  undefined2 cell;
  T_person *body;
  uint drawn;
  T_person *prey;
  T_position position;
  T_coords_short_3 mouth;
  T_person *victim;
  T_person *other;
  ushort here [2];
  int nearest;
  int distance;
  byte variant;
  byte phase;

  may_die = true;
  uVar4 = person->x;
  uVar8 = person->y;
  position.height = person->height;
  body = (T_person *)0x0;
  uVar22 = person->work_target;
  holding = false;
  struck = false;
  may_follow = false;
  if (((uVar22 != 0) && (found = (T_person *)object_by_id[uVar22], (found->flags2 & 1) == 0)) &&
     (found->class != 0)) {
    body = found;
  }
  position.x = uVar4;
  position.y = uVar8;
  if (body == (T_person *)0x0) {
    person->work_target = 0;
    body = (T_person *)create_object(6,8,person->tribe,(T_position *)&person->x);
    if (body != (T_person *)0x0) {
      request_angel_model(body,0x45,'\x01');
      person->work_target = body->id;
      uVar33 = body->flags3;
      body->flags3 = uVar33 | 0x100000;
      body->flags3 = uVar33 | 0x100100;
    }
  }
  if (person->frame_time == 0) {
    play_sound(person,0xdb,0);
  }
  if (body == (T_person *)0x0) goto LAB_004dd66d;
  step = person->substate;
  if (((step == 0) || (step == 10)) || (step == 0xd)) {
    person->flags2 = person->flags2 & 0xfdffffff;
    person->speed = 0;
    person->order_aux = 0;
    person->substate = step + 1;
  }
  person->flags2 = person->flags2 & 0xfffffffb;
  psVar1 = &person->life;
  if (person->water_delay == 0) {
    if (*psVar1 < 3) {
      *(byte *)(person->orders + 4) = (byte)person->orders[4] | 1;
    }
  }
  else {
    *psVar1 = 16000;
  }
  if (person->route == 0) {
    if (person->orders[6] != 0) {
      person->orders[6] = person->orders[6] - 1;
    }
  }
  else {
    *psVar1 = 16000;
  }
  breathing = person->orders[5] != 0;
  if (breathing) {
    play_sound(person,0xdc,0);
    person->orders[5] = person->orders[5] - 1;
  }
  if ((person->orders[4] & 2) != 0) {
    step = person->substate;
    person->orders[4] = person->orders[4] & 0xfffd;
    if (((step != 1) && (step != 0xb)) &&
       ((step != 0xc &&
        ((((step != 0xe && (step != 0x10)) && (step != 7)) && (step != 8)))))) {
      flag = true;
      if ((step == 6) && (person->animation_mode != 0)) {
        flag = false;
      }
      if (flag) {
        person->substate = 0x10;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
  }
  if ((person->flags2 & 0x2000) == 0) {
    if ((person->tree_delay != 0) && ((person->counter & 7) == 0)) {
      person->tree_delay = person->tree_delay - 1;
    }
  }
  else {
    step = person->substate;
    if ((((step != 1) && (step != 6)) && (step != 0xb)) &&
       (((step != 0xc && (step != 0xe)) &&
        ((step != 0x10 && ((step != 7 && (step != 8)))))))) {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
  if (((person->flags2 & 0x40000000) != 0) || ((person->assignment & 0x10) != 0)) {
    person->flags2 = person->flags2 & 0xffff7fff;
  }
  switch(person->substate - 1) {
  case 0x0:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      iVar29 = calc_point_height(person->x,person->y);
      if (person->height < (short)iVar29) {
        person->height = (short)iVar29;
      }
      person->height = person->height + 100;
      body->anchor_x = 0;
      body->anchor_y = 0;
      pbVar2 = (byte *)((int)&body->render_flags + 1);
      *pbVar2 = *pbVar2 | 2;
      play_sound(person,0xb2,0);
    }
    iVar29 = 2;
    do {
      uVar5 = person->x;
      uVar9 = person->y;
      position.height = person->height;
      mixed = game_state.random * 0x24a1 + 0x24df;
      uVar33 = mixed >> 0xd;
      drawn = uVar33 | mixed * 0x80000;
      mixed = drawn * 0x24a1 + 0x24df;
      game_state.random = mixed >> 0xd | mixed * 0x80000;
      drawn = game_state.random;
      position.x = uVar5;
      position.y = uVar9;
      move_by_angle(&position,(ushort)uVar33 & 0x7ff,(short)(game_state.random % 0x280));
      iVar26 = calc_point_height(position.x,position.y);
      position.height = (short)iVar26;
      object = create_object(7,3,person->tribe,&position);
      if (object != (T_object *)0x0) {
        object->height = object->height + -0x28;
        *(undefined2 *)&object->field_0x6c = 0x12;
        set_object_model(&object->sprite,0x2b,0x4ba);
      }
      iVar29 = iVar29 + -1;
    } while (iVar29 != 0);
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      uVar33 = uVar33 & 0xbfffffff;
      person->order_aux = 0;
      person->route_step = 1;
      person->timer = 0x24;
      person->orders[7] = 8;
      person->order_cell = 600;
      person->flags2 = uVar33;
    }
    sVar23 = person->timer + -1;
    person->timer = sVar23;
    if (sVar23 < 1) {
      body->render_flags = body->render_flags & 0xfdff;
      if ((((byte)session_flags & 8) == 0) && (((byte)demo_flags & 0x10) == 0)) {
        person->substate = 9;
        person->flags2 = person->flags2 | 0x40000000;
      }
      else {
        person->substate = 4;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    else {
      iVar29 = 0x22 - sVar23;
      if (iVar29 < 0x18) {
        if (0 < iVar29) {
          *(int *)&body->anchor_x =
               (int)(objs0_mem[(short)body->sprite].scale * iVar29) / 0x18;
        }
      }
      else {
        body->render_flags = body->render_flags & 0xfdff;
      }
    }
    break;
  case 0x1:
    if ((person->flags2 & 0x40000000) != 0) {
      person->order_phase = 0;
    }
    step = person->order_phase - 1;
    person->order_phase = step;
    if ((char)step < '\x01') {
      mixed = game_state.random * 0x24a1 + 0x24df;
      uVar33 = mixed >> 0xd;
      drawn = uVar33 | mixed * 0x80000;
      game_state.random = drawn;
      person->order_phase = ((byte)uVar33 & 7) + 8;
      mixed = game_state.random * 0x24a1 + 0x24df;
      uVar33 = mixed >> 0xd;
      drawn = uVar33 | mixed * 0x80000;
      game_state.random = drawn;
      person->heading = (ushort)uVar33 & 0x7ff;
    }
    may_follow = true;
    mixed = game_state.random * 0x24a1 + 0x24df;
    uVar33 = mixed >> 0xd;
    drawn = uVar33 | mixed * 0x80000;
    game_state.random = drawn;
    if (((byte)uVar33 & 0x3f) == 1) {
      person->orders[5] = 3;
    }
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      uVar33 = uVar33 & 0xbfffffff;
      person->order_aux = 0;
      person->route_step = 1;
      person->timer = 0x28;
      person->orders[7] = 0x10;
      person->order_cell = 600;
      person->flags2 = uVar33;
    }
    sVar23 = person->timer + -1;
    person->timer = sVar23;
    if (sVar23 < 1) {
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 0x3:
    if (person->route == 0) {
      may_follow = true;
      person->route_step = 1;
      flag = false;
      victim = (T_person *)0x0;
      for (iVar29 = 0; iVar29 < 4 && !flag; iVar29 = iVar29 + 1) {
        if ((person->tribe != iVar29) && (game_state.tribes[iVar29].people_by_model[8] != 0)) {
          flag = true;
        }
      }
      here[0] = person->x;
      here[1] = person->y;
      if (flag) {
        nearest = 0xfffffff;
        for (other = (T_person *)objects_active; other != (T_person *)0x0;
            other = (T_person *)other->next) {
          if ((((other->class == 1) && (other->model == 8)) && (other->tribe != person->tribe)) &&
             (distance = calc_distance_toroidal((short *)here,(short *)&other->x),
             distance < nearest)) {
            nearest = distance;
            victim = other;
          }
        }
      }
      if (victim == (T_person *)0x0) {
        nearest = 0xfffffff;
        for (iVar29 = 0; iVar29 < 4; iVar29 = iVar29 + 1) {
          if (person->tribe != iVar29) {
            for (other = (T_person *)game_state.tribes[iVar29].people; other != (T_person *)0x0;
                other = (T_person *)other->next_in_list) {
              if ((other->class == 1) && (other->state != 0x17)) {
                flag = true;
                if ((other->life < 1) || ((other->flags2 & 0x10000) != 0)) {
LAB_004dc07f:
                  flag = false;
                }
                else {
                  step = person->tribe;
                  if (((step == 0xff) || (enemy = other->tribe, enemy == 0xff)) ||
                     (enemy == step)) {
                    enemy = 1;
                  }
                  else {
                    enemy = game_state.alliances[(char)step] & '\x01' << (enemy & 0x1f);
                  }
                  if (((enemy != 0) || (enemy = other->tribe, enemy == step)) ||
                     (enemy == 0xff)) goto LAB_004dc07f;
                  kind = other->model;
                  if (kind == 5) {
                    if ((other->disguise & 0x3f) == 0) {
                      if ((other->disguise >> 6) != (int)(char)step) goto LAB_004dc0e8;
                    }
                    else if (enemy != step) goto LAB_004dc0e8;
                    goto LAB_004dc07f;
                  }
LAB_004dc0e8:
                  if (person->model == 5) {
                    if ((person->disguise & 0x3f) == 0) {
                      if ((person->disguise >> 6) != (int)(char)enemy) goto LAB_004dc114;
                    }
                    else if (enemy != step) goto LAB_004dc114;
                    goto LAB_004dc07f;
                  }
LAB_004dc114:
                  if ((other->flags4 & 0x1000) != 0) goto LAB_004dc07f;
                  if (person->model == 4) {
                    if ((((game_state.game_flags & 2) != 0) || (kind == 4)) || (kind == 7))
                    goto LAB_004dc084;
                    goto LAB_004dc07f;
                  }
                  if (person->model == 6) {
                    if (((game_state.game_flags & 2) != 0) && (kind == 7)) goto LAB_004dc07f;
                  }
                  else if ((person->model != 8) && (kind == 8)) goto LAB_004dc07f;
                }
LAB_004dc084:
                if ((flag) &&
                   (distance = calc_distance_toroidal((short *)here,(short *)&other->x),
                   distance < nearest)) {
                  nearest = distance;
                  victim = other;
                }
              }
            }
          }
        }
      }
    }
    else {
      victim = game_state.tribes[person->tribe != 1].shaman;
    }
    if (victim != (T_person *)0x0) {
      person->goal_x = victim->x;
      person->goal_y = victim->y;
      step = 5;
    }
    else {
      step = 2;
    }
    person->flags2 = person->flags2 | 0x40000000;
    person->substate = step;
    break;
  case 0x4:
    may_follow = true;
    if ((person->flags2 & 0x40000000) != 0) {
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->order_cell = 600;
      person->animation_mode = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
    }
    if (person->animation_mode == 0) {
      if ((char)step_angel_travel(person) != '\0') {
        person->animation_mode = 1;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
    }
    else if ((person->animation_mode == 1) && ((char)step_angel_look_around(person) != '\0')) {
      mixed = game_state.random * 0x24a1 + 0x24df;
      uVar33 = mixed >> 0xd;
      game_state.random = uVar33 | mixed * 0x80000;
      if (((byte)uVar33 & 0x3f) == 1) {
        person->orders[5] = 3;
      }
      uVar25 = angel_find_target_in_reach((T_building *)person);
      person->target = (ushort)uVar25;
      if ((ushort)uVar25 == 0) {
        uVar33 = (int)(short)person->goal_x - (int)(short)person->x;
        mixed = (int)uVar33 >> 0x1f;
        iVar29 = (uVar33 ^ mixed) - mixed;
        if ((iVar29 < 0x438) &&
           (uVar33 = (int)(short)person->goal_y - (int)(short)person->y,
           mixed = (int)uVar33 >> 0x1f, iVar29 = (uVar33 ^ mixed) - mixed, iVar29 < 0x438)) {
          step = 2;
        }
        else {
          step = 5;
        }
      }
      else {
        step = 6;
      }
      person->flags2 = person->flags2 | 0x40000000;
      person->substate = step;
    }
    break;
  case 0x5:
    uVar22 = person->target;
    target = (T_person *)0x0;
    flag = false;
    may_die = false;
    if (((uVar22 != 0) && (found = (T_person *)object_by_id[uVar22], (found->flags2 & 1) == 0)) &&
       (found->class != 0)) {
      target = found;
    }
    prey = target;
    if (target == (T_person *)0x0) {
LAB_004dc7bc:
      flag = true;
    }
    else {
      prey_is_angel = target->model == 8;
      object = building_at_person((T_object *)target,'\0');
      if (((target->flags2 & 0x800000) != 0) && (object == (T_object *)0x0)) goto LAB_004dc7bc;
      if ((person->flags2 & 0x40000000) != 0) {
        person->animation_mode = 0;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->flags2 = person->flags2 & 0xbfffffff;
      }
      if ((object == (T_object *)0x0) || (in_building = true, target->speed != 0)) {
        in_building = false;
      }
      phase = person->animation_mode;
      if (phase == 0) {
        may_follow = true;
        may_die = true;
        mixed = game_state.random * 0x24a1 + 0x24df;
        uVar33 = mixed >> 0xd;
        game_state.random = uVar33 | mixed * 0x80000;
        if (((byte)uVar33 & 0x3f) == 1) {
          person->orders[5] = 3;
        }
        if ((char)angel_circle_target(person,target) == '\0') {
          if (6 < person->tree_delay) {
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
            person->orders[5] = 8;
            person->tree_delay = 0;
            person->animation_mode = 1;
          }
        }
        else {
          person->animation_mode = 1;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        }
      }
      else if (phase == 1) {
        uVar22 = person->assignment;
        if ((uVar22 & 0x10) != 0) {
          person->route_step = 2;
          person->timer = 2;
          person->orders[7] = 0x400;
          person->assignment = uVar22 & 0xffef;
          if (prey_is_angel) {
LAB_004dc4bb:
            person->anchor_x = 200;
          }
          else {
            on_tower = false;
            if ((target->flags2 & 0x800000) != 0) {
              cell = CONCAT11((char)(target->y >> 8),(char)(target->x >> 8));
              uVar33 = (cell & 0xfe) * 2 | cell & 0xfe00;
              if ((((*(byte *)((int)&game_state.cells[0].flags + uVar33 * 4 + 1) & 2) != 0) &&
                  (object_by_id[(&game_state.cells[0].building)[uVar33 * 2] & 0x3ff]->model == 4))
                 && (object_by_id[(&game_state.cells[0].building)[uVar33 * 2] & 0x3ff]->state == 2))
              {
                on_tower = true;
              }
            }
            if ((on_tower) || (in_building)) goto LAB_004dc4bb;
            person->anchor_x = 0xa0;
          }
          person->speed = (short)person->anchor_x / 2;
        }
        if ((person->timer != 0) &&
           (sVar23 = person->timer + -1, person->timer = sVar23, sVar23 == 0)) {
          if ((!prey_is_angel) && (target->vehicle == 0)) {
            angel_scare_neighbours((T_object *)person,(T_object *)target);
          }
          person->route_step = 3;
        }
        uVar33 = person->flags2;
        if ((uVar33 & 0x2000) != 0) {
          person->flags2 = uVar33 & 0xffffdfff;
          person->flags2 = uVar33 & 0xfff7dfff;
          clear_push_velocity((T_object *)person);
        }
        person->tree_delay = 0;
        person->anchor_y = target->support_height + target->height;
        uVar22 = target->y;
        person->waypoint_x = target->x;
        person->waypoint_y = uVar22;
        set_formation_destination(person,&target->x);
        iVar29 = (int)(short)target->x;
        if (prey_is_angel) {
          uVar33 = iVar29 - (short)person->x;
          mixed = (int)uVar33 >> 0x1f;
          distance = (uVar33 ^ mixed) - mixed;
          if ((distance < 0x138) &&
             (uVar33 = (int)(short)target->y - (int)(short)person->y, mixed = (int)uVar33 >> 0x1f,
             distance = (uVar33 ^ mixed) - mixed, distance < 0x138)) {
            may_die = true;
            person->speed = person->speed << 1;
            angels_collide(person,target);
            person->animation_mode = 2;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
        }
        else {
          uVar33 = iVar29 - (short)person->x;
          mixed = (int)uVar33 >> 0x1f;
          distance = (uVar33 ^ mixed) - mixed;
          if ((distance < 0x1f8) &&
             (uVar33 = (int)(short)target->y - (int)(short)person->y, mixed = (int)uVar33 >> 0x1f,
             distance = (uVar33 ^ mixed) - mixed, distance < 0x1f8)) {
            person->speed = person->speed << 1;
            target->target = person->id;
            if ((target->flags2 & 0x100000) == 0) {
              target->previous_state = target->state;
              empty_unit_function(target);
              target->state = 0x28;
              init_object_state((T_object *)target);
            }
            person->animation_mode = 2;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
        }
      }
      else if (phase == 2) {
        uVar22 = person->assignment;
        uVar33 = 0;
        if ((uVar22 & 0x10) != 0) {
          person->timer = 0x1c;
          person->orders[7] = 0x30;
          person->assignment = uVar22 & 0xffef;
          person->anchor_y = person->height + 800;
          sVar23 = person->speed / 2;
          person->speed = sVar23;
          iVar29 = sVar23 * 0x1e;
          person->speed = (short)((int)(iVar29 + (iVar29 >> 0x1f & 0x1fU)) >> 5);
          cVar20 = angel_climb_clear((T_object *)person,person->heading);
          if (cVar20 == '\0') {
            person->flags2 = person->flags2 | 0x8000;
            person->route_step = 0;
            uVar22 = person->heading + 0x400 & 0x7ff;
            person->anchor_x = 0;
          }
          else {
            person->route_step = 4;
            uVar22 = person->heading;
            person->anchor_x = person->speed / 2;
          }
          release_route((T_object *)person);
          person->turn_to_x = uVar22;
          uVar33 = person->flags2;
          person->flags2 = uVar33 | 0x80;
          uVar33 = uVar33 | 0x1080;
          person->flags2 = uVar33;
        }
        if ((person->flags2 & 0x8000) == 0) {
          if ((target->id & 1) == 0) {
            uVar22 = person->heading - 0x16;
          }
          else {
            uVar22 = person->heading + 0x16;
          }
          uVar33 = angel_climb_clear((T_object *)person,uVar22 & 0x7ff);
          if ((char)uVar33 != '\0') {
            release_route((T_object *)person);
            person->turn_to_x = uVar22 & 0x7ff;
            uVar33 = person->flags2;
            person->flags2 = uVar33 | 0x80;
            uVar33 = uVar33 | 0x1080;
            person->flags2 = uVar33;
          }
        }
        sVar23 = person->timer + -1;
        person->tree_delay = 0;
        person->timer = sVar23;
        if ((!prey_is_angel) && (holding = true, sVar23 < 9)) {
          if (sVar23 == 7) {
            person->orders[5] = 4;
            person->anchor_x = 0;
            holding = false;
            uVar33 = person->flags2;
            person->flags2 = uVar33 | 0x2000;
            person->flags2 = uVar33 | 0x82000;
            add_velocity(&person->push_x,0x100,(int)(short)person->angle + 0x400U & 0x7ff);
            person->flags2 = person->flags2 & 0xffff7fff;
          }
          else if (sVar23 == 8) {
            target->substate = 1;
            angel_strike_person((int)person,target);
            struck = true;
          }
          else {
            holding = false;
          }
        }
        if (person->timer < 1) {
          person->flags2 = person->flags2 & 0xffff7fff;
          goto LAB_004dc7bc;
        }
      }
    }
    if (flag) {
      may_die = true;
      uVar22 = angel_find_target_in_reach((T_building *)person);
      person->target = uVar22;
      uVar33 = person->flags2 & 0xffff7fff;
      person->flags2 = uVar33;
      person->substate = (-(uVar22 == 0) & 0xfcU) + 6;
      person->flags2 = uVar33 | 0x40000000;
    }
    break;
  case 0x6:
    may_die = false;
    if ((person->flags2 & 0x40000000) != 0) {
      person->speed = 0;
      person->anchor_x = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      person->route_step = 1;
      person->order_cell = 500;
      person->orders[7] = 0xc;
      person->timer = 0x10;
      pbVar2 = (byte *)((int)&body->render_flags + 1);
      *pbVar2 = *pbVar2 | 2;
    }
    iVar29 = objs0_mem[(short)body->sprite].scale * (int)person->timer;
    iVar29 = iVar29 + (iVar29 >> 0x1f & 0xfU);
    iVar26 = iVar29 >> 4;
    body->anchor_x = (short)iVar26;
    body->anchor_y = (short)((uint)iVar26 >> 0x10);
    sVar23 = person->timer + -1;
    person->timer = sVar23;
    if (sVar23 == 0) {
      person->substate = 8;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 0x7:
    may_die = false;
    if ((person->flags2 & 0x40000000) != 0) {
      person->anchor_x = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      person->route_step = 0;
    }
    play_sound(0,0xb2,0);
    if ((person->orders[4] & 1) == 0) {
      *(undefined4 *)creation_args_top = 0x28;
      *(undefined4 *)&creation_args_top->field_0x4 = 6;
      creation_args_top->unit_ptr = (T_object *)0x40;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 1;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      create_object(7,9,person->tribe,(T_position *)&person->x);
    }
    delete_object(person);
    break;
  case 0x8:
    if ((person->flags2 & 0x40000000) != 0) {
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->flags2 = person->flags2 & 0xbfffffff;
    }
    switch(person->animation_mode) {
    case 0x0:
      if ((person->assignment & 0x10) != 0) {
        person->order_phase = 0x78;
        person->speed = 0x38;
        person->assignment = person->assignment & 0xffef;
        body->goal_x = game_state.tribes[player_tribe].camera_x;
        body->goal_y = game_state.tribes[player_tribe].camera_y;
        body->speed = game_state.tribes[player_tribe].camera_angle;
        position.x = body->goal_x;
        position.y = body->goal_y;
        position.height = 0;
        move_by_angle(&position,body->speed + 0x400U & 0x7ff,0x1a00);
        person->waypoint_x = position.x;
        person->waypoint_y = position.y;
        set_formation_destination(person,&person->waypoint_x);
        person->route_step = 6;
        person->anchor_x = 0xa0;
        person->anchor_y = 0xb00;
        person->orders[7] = 0x1c;
      }
      person->order_phase = person->order_phase - 1;
      distance = calc_distance_toroidal((short *)&person->x,(short *)&person->waypoint_x);
      flag = false;
      if (((char)person->order_phase < '\x01') || (0x3000 < distance)) {
LAB_004dcadb:
        flag = true;
      }
      else {
        iVar29 = (int)player_tribe;
        if (((game_state.tribes[iVar29].camera_x != body->goal_x) ||
            (game_state.tribes[iVar29].camera_y != body->goal_y)) ||
           (game_state.tribes[iVar29].camera_angle != body->speed)) goto LAB_004dcadb;
      }
      if (flag) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      else {
        uVar33 = (int)(short)person->waypoint_x - (int)(short)person->x;
        mixed = (int)uVar33 >> 0x1f;
        distance = (uVar33 ^ mixed) - mixed;
        if ((distance < 0x238) &&
           (uVar33 = (int)(short)person->waypoint_y - (int)(short)person->y,
           mixed = (int)uVar33 >> 0x1f, distance = (uVar33 ^ mixed) - mixed,
           distance < 0x238)) {
          person->animation_mode = 1;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        }
      }
      break;
    case 0x1:
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        iVar29 = calc_point_height(person->x,person->y);
        person->route_step = 1;
        person->timer = 0x20;
        person->order_cell = 0xb00 - (short)iVar29;
        person->anchor_x = 0;
        person->order_aux = 0;
        person->orders[7] = 0x18;
      }
      sVar23 = person->timer;
      if ((sVar23 < 0x13) && (9 < sVar23)) {
        person->orders[5] = 4;
      }
      if (sVar23 != 0) {
        person->timer = sVar23 + -1;
      }
      if ((person->timer == 0) &&
         (uVar33 = (int)person->height - (int)(short)person->anchor_y, mixed = (int)uVar33 >> 0x1f,
         (int)((uVar33 ^ mixed) - mixed) < 0x21)) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      person->route_step = 5;
      uVar22 = tribe_camera_heading(player_tribe,(T_position *)&person->x);
      release_route((T_object *)person);
      person->turn_to_x = uVar22;
      uVar33 = person->flags2;
      person->flags2 = uVar33 | 0x80;
      person->flags2 = uVar33 | 0x1080;
      break;
    case 0x2:
      uVar22 = person->assignment;
      if ((uVar22 & 0x10) != 0) {
        person->order_phase = 0x20;
        person->route_step = 6;
        person->orders[5] = 0;
        person->speed = 0x20;
        person->anchor_x = 0xa0;
        uVar37 = person->angle;
        person->anchor_y = 0x300;
        step = person->counter;
        person->orders[7] = 0x24;
        person->assignment = uVar22 & 0xffef;
        if ((step & 1) == 0) {
          uVar37 = uVar37 + 0x2ab;
        }
        else {
          uVar37 = uVar37 + 0x555;
        }
        release_route((T_object *)person);
        person->turn_to_x = uVar37 & 0x7ff;
        uVar33 = person->flags2;
        person->flags2 = uVar33 | 0x80;
        person->flags2 = uVar33 | 0x1080;
      }
      pbVar2 = &person->order_phase;
      *pbVar2 = *pbVar2 - 1;
      if (*pbVar2 == 0) {
        person->animation_mode = 3;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      break;
    case 0x3:
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 0xa:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->flags2 = uVar33 & 0xbfffffff;
      iVar29 = calc_point_height(person->x,person->y);
      person->height = (short)iVar29;
      person->flags4 = person->flags4 & 0xfffffbff;
      uVar22 = (short)iVar29 + 600;
      person->animation_mode = 5;
      person->height = uVar22;
      person->anchor_y = uVar22;
      person->route_step = 7;
      person->anchor_x = 0;
      request_angel_model(body,0x45,'\x01');
      start_one_off_morph((T_object *)body,0x4a,0x4a,1);
      pbVar2 = (byte *)((int)&person->render_flags + 1);
      *pbVar2 = *pbVar2 | 4;
    }
    step = person->animation_mode;
    switch(step) {
    case 1:
      uVar22 = person->assignment;
      if ((uVar22 & 0x10) != 0) {
        person->order_aux = 0;
        person->route_step = 1;
        person->timer = 0x12;
        person->orders[7] = 4;
        person->order_cell = 600;
        person->assignment = uVar22 & 0xffef;
      }
      sVar23 = person->timer + -1;
      person->timer = sVar23;
      if (sVar23 < 1) {
        person->substate = 0xc;
        person->flags2 = person->flags2 | 0x40000000;
      }
      break;
    case 2:
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->animation_mode = step - 1;
      break;
    case 3:
      uVar22 = person->orders[7] >> 2;
      person->orders[7] = uVar22;
      if (uVar22 < 4) {
        person->orders[7] = 4;
      }
      person->height = person->height + person->orders[7];
      break;
    case 4:
      puVar32 = &body->sprite;
      person->animation_mode = step - 1;
      set_object_model(puVar32,4,0x45);
      body->target = 0x198;
      body->assignment = 0x4a;
      body->frame_time = 0x20;
      uVar22 = body->render_flags;
      body->render_flags = uVar22 & 0xefff;
      body->render_flags = uVar22 & 0xebff;
      body->morph = objs0_mem[(short)*puVar32].morph_index;
      uVar22 = body->render_flags;
      body->render_flags = uVar22 | 0x8000;
      body->render_flags = uVar22 | 0x8080;
      uVar18 = *(undefined1 *)((int)puVar32 + 1);
      body->selection_flags = *(undefined1 *)puVar32;
      body->tree_delay = uVar18;
      body->water_delay = 0;
      person->height = person->height + 0x40;
      person->orders[7] = 0x20;
    }
    break;
  case 0xb:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->order_aux = 0;
      person->route_step = 1;
      person->water_delay = 1;
      person->animation_mode = 0;
      person->timer = 10;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->orders[7] = 4;
      person->order_cell = 600;
      person->flags2 = uVar33 & 0xbfffffff;
      game_state.game_flags = game_state.game_flags & 0xffffff7f;
    }
    switch(person->animation_mode) {
    case 0x0:
    case 0x3:
      if ((person->assignment & 0x10) != 0) {
        person->timer = 0x10;
        person->assignment = person->assignment & 0xffef;
      }
      uVar22 = person->timer - 1;
      person->timer = uVar22;
      if ((short)uVar22 < 1) {
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->animation_mode = (-(person->animation_mode == 0) & 0xfdU) + 4;
      }
      break;
    case 0x1:
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        person->timer = 8;
        create_angel(person,2);
        create_angel(person,3);
      }
      sVar23 = person->timer + -1;
      person->timer = sVar23;
      if (sVar23 < 1) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      break;
    case 0x2:
    case 0x5:
      if ((person->assignment & 0x10) != 0) {
        person->timer = 8;
        person->assignment = person->assignment & 0xffef;
      }
      iVar29 = 0;
      do {
        uVar33 = -(uint)(person->animation_mode == 2) & 0xfffffffe;
        iVar26 = uVar33 + 4;
        for (object = objects_active;
            (poVar36 = (T_object *)0x0, object != (T_object *)0x0 &&
            ((((object->class != 1 || (object->model != 8)) ||
              (uVar33 = (uint)object->tribe, uVar33 != (int)person->tribe)) ||
             (uVar33 = (uint)(byte)object->field_0x7c, poVar36 = object, uVar33 != iVar26 + iVar29
             )))); object = object->next) {
        }
        if (poVar36 != (T_object *)0x0) {
          uVar6 = poVar36->x;
          uVar10 = poVar36->y;
          position.height = poVar36->height;
          position.x = uVar6;
          position.y = uVar10;
          move_by_angle(&position,poVar36->angle + (-(ushort)(iVar29 == 0) & 0xfc00) + 0x200 & 0x7ff
                        ,0x74);
          move_object(poVar36,&position);
        }
        iVar29 = iVar29 + 1;
      } while (iVar29 < 2);
      sVar23 = person->timer + -1;
      person->timer = sVar23;
      if (sVar23 < 1) {
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->animation_mode = (-(person->animation_mode == 2) & 0xfdU) + 6;
      }
      break;
    case 0x4:
      if ((person->assignment & 0x10) != 0) {
        person->timer = 8;
        person->assignment = person->assignment & 0xffef;
        for (variant = 2; variant < 4; variant = variant + 1) {
          for (other = (T_person *)objects_active; other != (T_person *)0x0;
              other = (T_person *)other->next) {
            if ((((other->class == 1) && (other->model == 8)) && (other->tribe == person->tribe)) &&
               (other->water_delay == variant)) break;
          }
          if (other != (T_person *)0x0) {
            create_angel(other,variant + 2);
          }
        }
      }
      sVar23 = person->timer + -1;
      person->timer = sVar23;
      if (sVar23 < 1) {
        person->animation_mode = 5;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      break;
    case 0x6:
      if ((person->assignment & 0x10) != 0) {
        person->timer = 0x10;
        person->assignment = person->assignment & 0xffef;
      }
      uVar22 = person->timer - 1;
      person->timer = uVar22;
      if (uVar22 == 8) {
        iVar29 = 0;
        do {
          object = objects_active;
          while ((poVar36 = (T_object *)0x0, object != (T_object *)0x0 &&
                 ((((object->class != 1 || (object->model != 8)) ||
                   (object->tribe != person->tribe)) ||
                  (poVar36 = object, (uint)(byte)object->field_0x7c - iVar29 != 2))))) {
            object = object->next;
          }
          if (poVar36 != (T_object *)0x0) {
            poVar36->substate = 0x11;
            poVar36->flags2 = poVar36->flags2 | 0x40000000;
          }
          iVar29 = iVar29 + 1;
        } while (iVar29 < 4);
      }
      else if ((short)uVar22 < 1) {
        uVar22 = person->angle;
        release_route((T_object *)person);
        person->turn_to_x = uVar22 + 0x200 & 0x7ff;
        person->substate = 4;
        uVar33 = person->flags2;
        person->flags2 = uVar33 | 0x80;
        person->flags2 = uVar33 | 0x1080;
        person->flags2 = uVar33 | 0x40001080;
      }
    }
    break;
  case 0xf:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->route_step = 8;
      person->anchor_y = 0x600;
      person->orders[7] = 0x40;
      person->flags2 = uVar33 & 0xbfffffff;
      mixed = game_state.random * 0x24a1 + 0x24df;
      uVar33 = mixed >> 0xd;
      game_state.random = uVar33 | mixed * 0x80000;
      add_velocity(&person->push_x,0xa00,uVar33 & 0x7ff);
      person->order_phase = 0x10;
      uVar33 = person->flags2 & 0xffff7fff;
      person->flags2 = uVar33;
      uVar33 = uVar33 | 0x80000;
      person->flags2 = uVar33;
    }
    step = person->order_phase - 1;
    person->order_phase = step;
    if ((char)step < '\x01') {
      uVar33 = person->flags2;
      person->flags2 = uVar33 & 0xfff7ffff;
      person->flags2 = uVar33 & 0xfff77fff;
      clear_push_velocity((T_object *)person);
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 0x10:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->flags2 = uVar33 & 0xbfffffff;
      sVar23 = (ushort)person->water_delay << 4;
      uVar33 = CONCAT22((short)((uVar33 & 0xbfffffff) >> 0x10),sVar23);
      person->timer = sVar23;
    }
    sVar23 = person->timer + -1;
    person->timer = sVar23;
    if (sVar23 < 1) {
      uVar33 = game_state.random * 0x24a1 + 0x24df;
      mixed = uVar33 >> 0xd;
      game_state.random = mixed | uVar33 * 0x80000;
      release_route((T_object *)person);
      uVar33 = person->flags2;
      person->turn_to_x = (ushort)mixed & 0x7ff;
      person->substate = 4;
      person->flags2 = uVar33 | 0x80;
      person->flags2 = uVar33 | 0x1080;
      person->flags2 = uVar33 | 0x40001080;
    }
  }
  if ((may_follow) && (person->water_delay == 1)) {
    if ((PART(session_flags,3,1) & 6) == 0) {
      if (person->route == 0) {
        person->route = 1;
        lock_input(2);
        if (PART(game_state,838940,1) == '\0') {
          set_follow_camera_mode(0,0,0);
          if (game_state.portrait_person != person->id) {
            PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
            PART(game_state,838940,1) = 0;
            game_state.portrait_person = person->id;
          }
          start_portrait_follow(0);
        }
      }
    }
    else {
      person->water_delay = 6;
      person->route = 0;
    }
  }
  if ((may_die) && (person->water_delay == 0)) {
    if ((person->orders[6] == 0) ||
       ((int)angel_kill_limit <= (int)(uint)person->disguise)) {
      person->substate = 7;
    }
    else {
      if ((person->orders[4] & 1) == 0) goto LAB_004dd482;
      collapse_building_faces
                (object_by_id[person->work_target],0,0,0xffffffff,0,0,0xffffffff,0xffffffff,0);
      object = create_object(7,1,person->tribe,(T_position *)&person->x);
      if (object != (T_object *)0x0) {
        set_blast_parameters(object,3,2,5,0x62,0x8c,1,0);
      }
      person->substate = 8;
    }
    person->flags2 = person->flags2 | 0x40000000;
  }
LAB_004dd482:
  if ((person->class != 0) && (((fly_angel(person), holding || (breathing)) || (struck)))) {
    trans_obj_vertex_to_world_space((T_object *)body,&mouth,6);
    if (breathing) {
      position.x = mouth.x;
      position.y = mouth.y;
      position.height = mouth.z + -0x2e;
      move_by_angle(&position,body->angle,0x80);
      object = create_object(7,3,person->tribe,&position);
      if (object != (T_object *)0x0) {
        object->speed = person->speed + 0x28;
        sVar23 = body->max_life;
        object->turn_to_x = person->angle;
        object->turn_to_y = sVar23 + 0x293U & 0x7ff;
        uVar33 = object->flags2;
        object->flags2 = uVar33 | 0x1000;
        object->flags2 = uVar33 | 0x1080;
        *(undefined2 *)&object->field_0x6c = 0xc;
        object->flags4 = object->flags4 | 0x200;
        set_object_model(&object->sprite,0x1f,0x454);
        uVar33 = object->flags3;
        object->flags3 = uVar33 | 0x100;
        object->flags3 = uVar33 | 0x40100;
        sVar23 = person->velocity_y;
        object->velocity_x = person->velocity_x;
        object->velocity_y = sVar23;
        object->velocity_height = person->velocity_height;
      }
    }
    if (holding) {
      position.x = mouth.x;
      position.y = mouth.y;
      position.height = mouth.z + -0x2e;
      iVar29 = calc_point_height(position.x,position.y);
      if (position.height < (short)iVar29) {
        position.height = (short)iVar29;
      }
      move_object((T_object *)prey,&position);
      sVar23 = person->velocity_y;
      prey->velocity_x = person->velocity_x;
      prey->velocity_y = sVar23;
      prey->velocity_height = person->velocity_height;
    }
    if ((struck) && (((byte)session_flags & 8) == 0)) {
      position.x = mouth.x;
      position.y = mouth.y;
      position.height = mouth.z + -0x2e;
      object = create_object(7,0x27,person->tribe,&position);
      if (object != (T_object *)0x0) {
        object->height = position.height;
      }
    }
  }
LAB_004dd66d:
  return 0;
}
