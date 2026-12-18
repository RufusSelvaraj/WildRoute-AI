# WildRoute AI: Hackathon Guide

Everything you need to demo, pitch and defend the project.

## 1. Before the event (30 minutes)

1. `npm install`, then `npm test` (should show 22 passing) and `npm run build`.
2. Deploy on Render (see README). Open the live URL on your phone and on a laptop.
3. Test Driver Mode on the deployed HTTPS link, both Demo drive and Live GPS.
4. Keep `npm run dev` running locally as a backup, and record a 90-second screen video of the demo.
5. Charge your phone. Turn the phone volume up for the voice alerts.

## 2. The 3-minute demo

| Time | Do this | Say this |
|---|---|---|
| 0:00 | Home page | "Wildlife-vehicle collisions kill animals and people on forest highways. Signs are static. WildRoute AI makes the warning dynamic." |
| 0:20 | Risk Map. Drag the hour slider to 18:00, switch to Fog | "Same road, different risk. At dusk in fog an elephant corridor goes from moderate to critical." |
| 0:50 | Click Mudumalai. Point at the factor bars | "The score is explainable. Collision history, animal activity, traffic, visibility, recent sightings. A forest officer can see why." |
| 1:15 | Report a sighting on the map | "A ranger reports an elephant herd. Watch the score jump, and it fades over 48 hours." |
| 1:40 | Driver Mode, Demo drive, speed 70 | "This is the core feature. As the car approaches, we warn by distance, ETA and safe speed, with a voice alert." Let it go over the safe speed. |
| 2:15 | Route Planner, Coimbatore to Valparai | "Planning a trip? It shows which corridors you cross and the safest time to pass them." |
| 2:40 | Dashboard | "For authorities: hotspots, species, season and hour patterns to decide where underpasses and speed controls go first." |
| 2:55 | Close | "Predict the crossing. Prevent the collision." |

## 3. Pitch outline (5 slides)

1. **Problem**: collisions, deaths, economic and conservation cost, static signage.
2. **Solution**: dynamic risk score plus real-time driver warnings.
3. **How it works**: five factors, explainable, live weather, community sightings.
4. **Impact and users**: drivers, rangers, highway and forest authorities.
5. **Roadmap**: real data, trained model, sensors, mobile app, mitigation planning.

## 4. Questions judges will ask

**Is the data real?** The corridors are real places with approximate coordinates. The incident history is synthetic demo data, and we label it that way in the app. The design lets forest departments load real records into the same schema.

**Is it actually AI?** Today it is an explainable rule-based model built from ecological factors. We chose that on purpose: officials need to see why a road is flagged. The scoring function is isolated so a gradient-boosting model trained on real collisions can replace it without touching the rest of the system.

**How is this different from warning signs?** Signs never change. This changes by hour, season, weather and what was seen an hour ago, and it reaches the driver in the car.

**What if there is no network in the forest?** Driver Mode caches the corridor list on the device and keeps warning offline. It shows an "Offline mode" badge.

**Will drivers use it?** Voice alerts mean no screen interaction. The next step is integrating with navigation apps so drivers do not need a separate app.

**How do you get real sightings?** Rangers, tourists and drivers report through the app. Roadmap: ranger verification, camera traps and acoustic sensors.

**How would you scale it?** The engine is stateless and the store is MongoDB, so it scales horizontally. Corridors are data, not code, so adding a state means adding records.

**Privacy?** The server does not store GPS positions. Driver checks are processed and discarded.

## 5. 24-hour build timeline (if you are rebuilding)

| Hours | Goal |
|---|---|
| 0-2 | Problem, data model, corridor list, risk formula on paper |
| 2-6 | Risk engine, API, tests |
| 6-12 | Map, corridor panel, driver mode |
| 12-16 | Route planner, sightings, dashboard |
| 16-20 | Deploy, mobile testing, polish, error states |
| 20-23 | Demo script, slides, rehearsal, backup video |
| 23-24 | Freeze. No new features. |

## 6. Checklist right before presenting

- [ ] Live URL loads and shows 17 corridors
- [ ] Driver Mode demo drive reaches a critical alert and speaks
- [ ] Route Planner returns a result (needs internet for the road line)
- [ ] Phone Wi-Fi hotspot ready if venue Wi-Fi fails
- [ ] Backup video and local `npm run dev` ready
- [ ] You can explain the five factors without looking at the screen

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| Blank map tiles | The venue is blocking the tile server. Use a phone hotspot. |
| Route shows a straight line | Road routing is unreachable. The app says so. Switch networks. |
| No voice | Click Start driving first (browsers require a click), check the mute button and volume. |
| GPS denied | Allow location for the site in browser settings. GPS needs HTTPS or localhost. |
| Mongo error on start | The app falls back to memory automatically. Check `MONGODB_URI` and Atlas IP allow-list. |
| Port already used | Set `PORT` in `server/.env` and update the proxy in `client/vite.config.ts`. |
