1. Project at a glance
Project

MARG DRISHTI

The name essentially conveys “path/route vision” or visibility into a vehicle's journey.

Hackathon

Smart India Hackathon 2026 (SIH 2026)

Problem Statement ID

26127

Problem Statement

City-Wide AI Engine for Multi-Camera ANPR Trajectory Tracking and Urban Traffic Analytics

Theme

Smart Automation

Category

Software

Team

Team Vyuh 
SMART INDIA HACKATHON 2026

2. What problem is this project solving?

Imagine a city has 1,000 CCTV cameras.

Camera A sees:

Vehicle GJ01AB1234 at 10:00 AM

Camera B sees:

Vehicle GJ01AB1234 at 10:08 AM

Camera C sees:

Vehicle GJ01AB1234 at 10:19 AM

Normally, these may remain three separate observations.

The major problem identified by the project is that individual cameras can scan plates, but they don't necessarily cooperate to reconstruct the vehicle's complete journey. 
SMART INDIA HACKATHON 2026

MARG DRISHTI wants to convert:

Camera A → Camera B → Camera C

into:

Vehicle X → Journey → Route → Time → Location → Evidence

That is the central concept.

3. The simplest possible explanation

Think of the system as:

Google Maps + CCTV + Number Plate Recognition + AI + Traffic Analytics

But instead of helping a person navigate, it helps the system understand how vehicles are moving through a city.

For example:

Vehicle enters city
        ↓
Camera 1 detects plate
        ↓
ANPR reads plate
        ↓
AI validates detection
        ↓
Event sent to Kafka
        ↓
Other cameras detect same vehicle
        ↓
System associates sightings
        ↓
PostGIS maps road network
        ↓
Trajectory reconstructed
        ↓
GIS dashboard displays journey
4. What is ANPR?
ANPR = Automatic Number Plate Recognition

This is one of the most important terms in the entire project.

ANPR is a computer-vision system that automatically:

Detects a vehicle.
Finds its number plate.
Reads the characters on the plate.
Converts them into machine-readable text.
Associates that plate with time/location/camera information.

Example:

Camera image:

[CAR]
 └── [GJ01AB1234]

ANPR produces something like:

Plate = GJ01AB1234
Time = 10:15:32
Camera = CAM_042
Location = 23.0225, 72.5714
Confidence = 96.7%

The PDF specifically proposes combining the plate text with the original image crop, OCR confidence score, and GPS information as evidence. 
SMART INDIA HACKATHON 2026

5. What is OCR?
OCR = Optical Character Recognition

OCR converts text contained in an image into actual digital characters.

For example:

IMAGE:
 ┌─────────────┐
 │ GJ01AB1234  │
 └─────────────┘

       ↓ OCR

"GJ01AB1234"

The project proposes PaddleOCR.

The PDF specifically mentions that PaddleOCR provides multilingual OCR and includes Devanagari recognition in its PP-OCRv3 family. 
SMART INDIA HACKATHON 2026

6. Why Devanagari OCR matters

India is multilingual.

A practical city surveillance system cannot assume every piece of relevant text is English/Latin-script.

Devanagari

Devanagari is the writing system used for languages such as:

Hindi
Marathi
Nepali
Sanskrit

The project references PaddleOCR's support for Devanagari recognition.

PP-OCRv3

This is a version/family within PaddleOCR's OCR model ecosystem.

The PDF specifically identifies PP-OCRv3 as having Devanagari recognition support. 
SMART INDIA HACKATHON 2026

7. The biggest innovation: Cross-camera tracking

This is arguably the most important part of MARG DRISHTI.

Traditional system:

Camera 1 → Vehicle detected
Camera 2 → Vehicle detected
Camera 3 → Vehicle detected

The system doesn't necessarily know that all three observations represent the same journey.

MARG DRISHTI attempts to create:

Vehicle ID
   ↓
Camera 1
   ↓
Time
   ↓
Camera 2
   ↓
Time
   ↓
Camera 3
   ↓
Time
   ↓
Complete trajectory

The PDF calls this City-Wide Identity: connecting separate camera sightings into a continuous timeline for a vehicle. 
SMART INDIA HACKATHON 2026

8. What does "trajectory" mean?
Trajectory

A trajectory is the path followed by something over time.

For a vehicle:

A → B → C → D

is its trajectory.

But MARG DRISHTI isn't satisfied with simply displaying:

Camera A
Camera B
Camera C

It wants to map the journey onto the actual road network.

That is why the PDF calls it:

Road-Aware Trajectory

Instead of:

Camera A ●

       ● Camera B

the system attempts to represent:

        Road
A ●────────────● B
                \
                 \
                  ● C

The PDF specifically says PostGIS is used to map actual driving paths on real streets rather than simple points. 
SMART INDIA HACKATHON 2026

9. What is PostGIS?
PostGIS = PostgreSQL + GIS capabilities

PostGIS is a spatial database extension for PostgreSQL.

It allows databases to understand geographical objects such as:

Points
Lines
Roads
Coordinates
Polygons
Distances
Spatial relationships

Instead of storing:

Camera = 42

you can associate it with:

Latitude = ...
Longitude = ...
Road = ...

and perform geographical queries.

The PDF says PostGIS provides spatial storage, querying and spatial indexes. 
SMART INDIA HACKATHON 2026

10. What is GIS?
GIS = Geographic Information System

GIS is technology used to work with information connected to geographical locations.

In this project, GIS allows the dashboard to display:

Cameras
Vehicles
Roads
Routes
Traffic density
Congestion
Vehicle movement

So instead of looking at thousands of database records, an authority can see the information on a map.

11. What is pgRouting?
pgRouting

pgRouting is a routing/network-analysis extension associated with PostgreSQL/PostGIS.

It helps answer questions such as:

What road path connects Point A and Point B?

The PDF says pgRouting provides routing and network-analysis capabilities. 
SMART INDIA HACKATHON 2026

This is extremely important for the project's road-aware trajectory reconstruction.

12. Why simple GPS points aren't enough

Suppose:

Camera A = GPS Point 1
Camera B = GPS Point 2

A naive system might draw:

A ───────────── B

But the vehicle may actually have travelled:

A
│
├──── Road 1
│
└──── Road 2
       │
       └──── Road 3
               │
               B

Road-aware routing attempts to reconstruct the path according to the actual road network.

That's one of the technical differentiators highlighted in the PDF. 
SMART INDIA HACKATHON 2026

13. What is Kafka?
Apache Kafka

Apache Kafka is a distributed event-streaming platform.

In this project, cameras can generate enormous numbers of events.

For example:

Camera 1 → Event
Camera 2 → Event
Camera 3 → Event
Camera 4 → Event
...
Camera 500 → Event

Instead of sending everything directly into one processing component, Kafka acts as a buffer and event-streaming layer.

The PDF specifically proposes:

Cameras
   ↓
Kafka
   ↓
AI Workers
   ↓
PostGIS
   ↓
GIS Dashboard

and identifies Kafka's partitioning, parallel processing and fault tolerance as important scalability properties. 
SMART INDIA HACKATHON 2026

14. Why Kafka is important

Suppose the network temporarily fails.

Without buffering:

Camera → Server
          X
       NETWORK FAIL

       DATA LOST

With Kafka:

Camera
  ↓
Kafka Buffer
  ↓
Network temporarily unavailable
  ↓
Data retained
  ↓
Processing resumes

The PDF describes this as resilient infrastructure, using Kafka buffering to prevent data loss during unexpected network drops. 
SMART INDIA HACKATHON 2026

15. What are AI Workers?

AI workers are processing units that perform computational tasks such as:

Image processing
Vehicle detection
Plate detection
OCR
Validation
Tracking
Event generation

Instead of one enormous AI process doing everything:

ONE PROCESS
 ├─ Camera 1
 ├─ Camera 2
 ├─ Camera 3
 ├─ ...
 └─ Camera 500

the system can distribute work:

Kafka
 ├── AI Worker 1
 ├── AI Worker 2
 ├── AI Worker 3
 └── AI Worker N

This is distributed processing.

16. YOLO

The PDF references YOLO26 as supporting real-time object detection and multiple export formats including ONNX. 
SMART INDIA HACKATHON 2026

YOLO

YOLO is a family of real-time computer-vision object-detection models.

The basic job is:

Find objects inside an image/video frame.

For example:

Image
 ↓
YOLO
 ↓
┌──────────────────────┐
│      CAR             │
│   ┌─────────────┐    │
│   │ GJ01AB1234  │    │
│   └─────────────┘    │
└──────────────────────┘

The system can use detection to identify vehicles before extracting plate information.

17. ONNX
ONNX = Open Neural Network Exchange

ONNX is a model format/ecosystem intended to make machine-learning models more portable across different frameworks and runtimes.

The PDF specifically notes YOLO26's ability to export to formats including ONNX. 
SMART INDIA HACKATHON 2026

In practical terms:

AI Model
   ↓
ONNX
   ↓
Potentially different inference environments

This can be useful for deployment flexibility.

18. The complete technical pipeline

The architecture implied by the PDF can be understood as:

                CCTV / ANPR CAMERAS
                         │
                         ▼
                  Video / Frames
                         │
                         ▼
                 Frame Sampling
                         │
                         ▼
                 YOLO Detection
                         │
                         ▼
                Vehicle / Plate Crop
                         │
                         ▼
                   Image Preprocessing
                         │
                         ▼
                     PaddleOCR
                         │
                         ▼
                Plate Text + Confidence
                         │
                         ▼
                    RTO Validation
                         │
                         ▼
                 Temporal Fusion
                         │
                         ▼
                    Event Creation
                         │
                         ▼
                       KAFKA
                         │
                         ▼
                  Distributed AI Workers
                         │
                         ▼
             Cross-Camera Association
                         │
              ┌──────────┴──────────┐
              ▼                     ▼
        Camera Topology        Travel Time
              │                     │
              └──────────┬──────────┘
                         ▼
                    pgRouting
                         │
                         ▼
                      PostGIS
                         │
                         ▼
                    GIS Dashboard
                         │
             ┌───────────┼────────────┐
             ▼           ▼            ▼
          Journey     Traffic      Alerts
          Replay      Analytics    & Security

This combines the individual technologies and mitigation methods explicitly described in the PDF. 
SMART INDIA HACKATHON 2026

19. What is image preprocessing?

Before OCR reads a plate, the image may need improvement.

Real-world problems include:

Poor lighting
Rain
Motion blur
Dirty plates
Damaged plates
Bad viewing angles

The PDF explicitly identifies these as recognition challenges. 
SMART INDIA HACKATHON 2026

Possible preprocessing concepts include:

Raw image
   ↓
Crop plate
   ↓
Resize
   ↓
Noise reduction
   ↓
Contrast/brightness adjustment
   ↓
OCR

The PDF's stated mitigation is:

Image Preprocessing + PaddleOCR + RTO Validation + Temporal Fusion. 
SMART INDIA HACKATHON 2026

20. What is RTO validation?
RTO = Regional Transport Office

The project proposes using RTO validation as one layer for improving plate-recognition reliability. 
SMART INDIA HACKATHON 2026

Conceptually:

OCR says:
GJ01AB1234

        ↓

Validation

        ↓

Is this plate format / registration
consistent with expected vehicle-registration data?

This can help reduce OCR mistakes.

21. What is temporal fusion?
Temporal

Related to time.

Fusion

Combining multiple pieces of information.

Temporal Fusion

Instead of trusting one frame:

Frame 1 → GJ01AB1234

the system can consider several observations over time:

Frame 1 → GJ01AB1234
Frame 2 → GJ01AB1234
Frame 3 → GJ01AB1234
Frame 4 → GJ01AB1284

The repeated observations can help determine which interpretation is more reliable.

The PDF explicitly lists Temporal Fusion as part of the recognition mitigation strategy. 
SMART INDIA HACKATHON 2026

22. The timestamp problem

Different cameras may have different clocks.

Example:

Camera A:
10:00:00

Camera B:
10:04:30

Camera C:
09:59:20

If these aren't synchronized, the trajectory could become logically impossible.

The PDF explicitly identifies:

Synchronization

as a challenge because different cameras can have inconsistent timestamps. 
SMART INDIA HACKATHON 2026

23. Timestamp normalization

The proposed solution is:

Timestamp Normalization

and

Active Camera Time Calibration

Essentially, the system attempts to bring camera timestamps onto a consistent temporal reference.

Conceptually:

Camera A time
       ↓
Normalize

Camera B time
       ↓
Normalize

Camera C time
       ↓
Normalize

        ↓

Common timeline

The PDF explicitly lists these as synchronization mitigation methods. 
SMART INDIA HACKATHON 2026

24. The scale problem

Imagine:

500 cameras
4 lanes per camera
25 FPS
continuous operation

The number of video frames becomes enormous.

Processing every frame may be unnecessary.

Therefore the project proposes:

Frame Sampling

Instead of:

Frame 1
Frame 2
Frame 3
Frame 4
Frame 5
...

you could process selected frames:

Frame 1
      ↓
Frame 5
      ↓
Frame 10
      ↓
Frame 15

This reduces computational requirements.

The PDF combines Frame Sampling + Kafka Buffering + Distributed AI Workers as its scale mitigation strategy. 
SMART INDIA HACKATHON 2026

25. Cross-camera tracking problem

A vehicle isn't guaranteed to appear continuously.

Example:

CAM A
  ↓
Vehicle detected

       3 km road

CAM B
  ↓
Vehicle detected

The vehicle disappeared from the camera network between A and B.

The PDF specifically identifies this as a challenge: vehicles may temporarily disappear between camera locations. 
SMART INDIA HACKATHON 2026

26. How MARG DRISHTI attempts to solve that

The PDF lists:

Plate ID
Camera topology
Travel time
Network routing

as tracking inputs. 
SMART INDIA HACKATHON 2026

Imagine:

Camera A
10:00

       ↓

Camera B
10:07

If the cameras are 5 km apart and the observed vehicle's travel time is plausible, that observation can contribute to the association.

So the system isn't simply asking:

"Did I see the same plate?"

It is also asking:

"Does this observation make sense in space and time?"

27. Camera topology
Topology

The structure/relationship between connected elements.

For cameras:

CAM A
  │
  ├── CAM B
  │
  └── CAM C
       │
       └── CAM D

This gives the system knowledge about which camera locations/road segments are connected.

That can help determine plausible vehicle movement.

28. Travel-time reasoning

Suppose:

Camera A → Camera B
Distance = 10 km

Vehicle appears:

A: 10:00
B: 10:01

That might be suspicious/impossible under normal road conditions.

But:

A: 10:00
B: 10:15

may be much more plausible.

Thus travel time becomes a useful feature for cross-camera association.

The PDF explicitly includes travel time in its tracking strategy. 
SMART INDIA HACKATHON 2026

29. Evidence-backed intelligence

One of the strongest concepts in the project is:

Evidence-Backed Intel

The system doesn't just say:

Vehicle GJ01AB1234 was here.

It attempts to retain:

Plate text
+
Original image crop
+
OCR confidence
+
GPS
+
Camera
+
Timestamp

The PDF explicitly describes this combination. 
SMART INDIA HACKATHON 2026

This is especially relevant for investigations.

30. What is an OCR confidence score?

A confidence score indicates how strongly the OCR system believes its recognition is correct.

Example:

GJ01AB1234
Confidence: 98%

versus:

GJ01AB1234
Confidence: 54%

A lower confidence result could be treated differently from a high-confidence result.

31. Real-time alerts

The system isn't just for historical analysis.

The PDF proposes real-time alerts for:

Blacklisted vehicles

A vehicle appearing on a watchlist/blacklist.

Boundary crossings

A vehicle crossing a defined geographical boundary.

Suspicious driving behaviour

Potentially unusual movement patterns.

The PDF explicitly lists these three alert categories. 
SMART INDIA HACKATHON 2026

32. What is a tripwire?

A tripwire in this context is a virtual geographical trigger.

Imagine drawing:

       RESTRICTED ZONE

   ┌─────────────────────┐
   │                     │
   │         🚗          │
   │                     │
   └─────────────────────┘

When a tracked vehicle crosses the defined boundary:

Vehicle → boundary crossed
             ↓
           ALERT

The PDF says the system can improve safety through restricted-zone and tripwire alerts. 
SMART INDIA HACKATHON 2026

33. Urban traffic analytics

The project isn't solely a surveillance system.

It also wants to derive traffic intelligence.

The PDF identifies:

Traffic density
Speed
OD patterns
Congestion
Route density
Historical mobility patterns

as important outputs. 
SMART INDIA HACKATHON 2026

34. What is traffic density?

Traffic density describes how many vehicles are occupying a particular road segment/area at a particular time.

Example:

Road A
09:00 → 20 vehicles
10:00 → 70 vehicles
11:00 → 150 vehicles

The system can visualize that spatially.

35. What is OD?
OD = Origin-Destination

An OD pattern describes:

Where vehicles start and where they eventually go.

Example:

Origin                 Destination

Satellite              Airport
     │                     ▲
     └──────────────→──────┘

An OD matrix could conceptually look like:

Origin	Destination	Vehicles
A	B	1,250
A	C	740
B	D	1,080

The PDF specifically lists OD patterns and route-density analysis. 
SMART INDIA HACKATHON 2026

36. What is congestion?

Congestion occurs when traffic demand exceeds the practical capacity of a road network, causing slower movement and delays.

The PDF gives Bengaluru as an example:

74.4% congestion and 168 hours lost in rush-hour traffic/year, attributed to the TomTom Traffic Index 2025 reference. 
SMART INDIA HACKATHON 2026

The project uses this as motivation for city-scale traffic intelligence.

37. Behavioral route anomaly

This is one of the more complex terms.

Anomaly

Something that deviates from an expected pattern.

Suppose a vehicle normally travels:

Home → Office

but suddenly:

Home → Restricted Area → Sensitive Location

or repeatedly follows an unusual route.

The system could potentially flag the route as anomalous.

The research comparison table lists Behavioral Route Anomaly as one of MARG DRISHTI's proposed differentiating features. 
SMART INDIA HACKATHON 2026

38. City-wide identity

This is different from simply recognizing a plate.

Plate recognition:
Camera sees:
GJ01AB1234
City-wide identity:
GJ01AB1234

10:00 → Camera A
10:08 → Camera B
10:15 → Camera D
10:27 → Camera F
11:02 → Camera H

Now the system has a continuous movement history.

The PDF calls this City-Wide Identity. 
SMART INDIA HACKATHON 2026

39. Proof Gallery

The project proposes a Proof Gallery.

This provides visual evidence for detected plates.

Instead of an investigator seeing only:

Plate: GJ01AB1234

they can potentially inspect the corresponding image crop.

The PDF specifically identifies the Proof Gallery as an operational feature. 
SMART INDIA HACKATHON 2026

40. Event-based storage

Rather than retaining every video frame forever, the project proposes:

Event-based storage

Store important events such as:

Vehicle detected
Plate recognized
Camera ID
Timestamp
Location
Confidence
Image crop
Alert

instead of depending on storing the entire continuous video stream.

The PDF says event-based storage reduces dependence on retaining every video frame. 
SMART INDIA HACKATHON 2026

41. Docker
Docker

Docker is a containerization technology.

It allows applications and their dependencies to be packaged together.

Conceptually:

Application
+
Libraries
+
Dependencies
+
Configuration
       ↓
    Container
       ↓
Deploy consistently

The PDF identifies Docker as enabling reproducible deployment. 
SMART INDIA HACKATHON 2026

Reproducible deployment

Means the system can be deployed in a predictable, repeatable environment rather than behaving differently because of different machine configurations.

42. Scalability
Scalability

The ability of a system to handle increasing workload.

The proposed architecture:

Cameras
   ↓
Kafka
   ↓
AI Workers
   ↓
PostGIS
   ↓
GIS Dashboard

is designed to scale across distributed streams. 
SMART INDIA HACKATHON 2026

43. Fault tolerance
Fault tolerance

The ability of a system to continue functioning despite failures.

For example:

Worker 1 ❌

Worker 2
Worker 3
Worker 4
   ↓
Continue processing

Kafka's distributed architecture is identified in the PDF as supporting fault tolerance. 
SMART INDIA HACKATHON 2026

44. Partitioning

Kafka uses partitions to divide streams of events.

Conceptually:

Kafka Topic
 ├── Partition 1
 ├── Partition 2
 ├── Partition 3
 └── Partition 4

Different workers can process different partitions in parallel.

That contributes to scalability.

45. Distributed event streaming
Event

A meaningful occurrence:

Vehicle detected
Streaming

Events are processed continuously as they arrive.

Distributed

Processing is spread across multiple machines/workers.

So:

Distributed event streaming

means continuously processing large volumes of events across a distributed system.

The PDF identifies Apache Kafka as providing distributed, durable and fault-tolerant event streaming. 
SMART INDIA HACKATHON 2026

46. Real-world deployment

The project doesn't intend to replace every existing camera.

Instead, the PDF proposes:

Institutional Deployment

Integration and customization with existing:

Smart City infrastructure
Law-enforcement infrastructure
CCTV infrastructure
ANPR infrastructure
Long-Term Operations

It proposes:

AMC
SLA-based support

while leveraging existing CCTV/ANPR infrastructure. 
SMART INDIA HACKATHON 2026

47. AMC
AMC = Annual Maintenance Contract

An AMC generally provides ongoing maintenance/support for deployed systems.

For a city-scale platform, this could involve:

Software maintenance
Infrastructure support
Updates
Monitoring
Troubleshooting

The PDF specifically mentions AMC as part of long-term operations. 
SMART INDIA HACKATHON 2026

48. SLA
SLA = Service Level Agreement

An SLA defines expected service/support levels.

For example, conceptually:

System uptime target
Response time
Issue resolution target
Support availability

The PDF proposes SLA-based support. 
SMART INDIA HACKATHON 2026

49. Who benefits?

The PDF identifies four major target audiences.

A. Law Enforcement

They can use:

City-wide plate searches
Multi-camera tracking
Chronological trajectory replay
Real-time blacklist alerts
Anomaly alerts

SMART INDIA HACKATHON 2026

B. Investigation Teams

They can obtain:

Density information
Speed information
Congestion information
OD patterns
Route-density analysis
Diversion/intervention planning data

SMART INDIA HACKATHON 2026

C. Urban Planners

They can study:

Historical mobility
Route usage
Recurring congestion corridors
Traffic/infrastructure requirements

SMART INDIA HACKATHON 2026

D. Traffic Authorities

They get an evidence chain:

Plate
 ↓
Camera
 ↓
Time
 ↓
Location
 ↓
Image evidence

This enables faster verification of vehicle movement and a stronger digital evidence trail. 
SMART INDIA HACKATHON 2026

50. Social impact

The PDF identifies several social benefits:

Better city-wide situational awareness
Faster blacklisted-vehicle tracking
Timestamped plate evidence
Restricted-zone alerts
Tripwire alerts
Improved safety

SMART INDIA HACKATHON 2026

Situational awareness

Means understanding what is happening, where it is happening, and how it is changing.

51. Economic impact

The project aims to:

Reuse existing infrastructure

Rather than replacing the entire CCTV network.

Reduce replacement costs

Because existing CCTV/ANPR infrastructure can be leveraged.

Reduce software licensing dependency

Through an open-source technology stack.

Scale gradually

From:

Pilot
 ↓
Few cameras
 ↓
District
 ↓
City

The PDF explicitly lists these benefits. 
SMART INDIA HACKATHON 2026

52. Technological impact

The project combines:

ANPR
+
OCR
+
Tracking
+
GIS
+
Analytics

into a single platform. 
SMART INDIA HACKATHON 2026

The particularly important technological claim is:

Road-aware trajectory reconstruction using pgRouting.

And:

Kafka-based streaming enables multi-camera processing. 
SMART INDIA HACKATHON 2026

53. Competition / existing solutions

The PDF compares MARG DRISHTI against:

NEXLANE
Volty
VisionIQ

The comparison covers:

Feature	MARG DRISHTI
ANPR + OCR	✅
Centralized Monitoring	✅
Real-time Alerts	✅
Traffic Analytics	✅
Cross-Camera Trajectory	✅
Road-Aware GIS Journey	✅
OD / Mobility Analytics	✅
Behavioral Route Anomaly	✅

The comparison table marks the latter advanced capabilities as differentiators for MARG DRISHTI. 
SMART INDIA HACKATHON 2026

54. Research basis

The PDF cites CityFlow.

CityFlow

A city-scale multi-camera tracking research benchmark/dataset.

The PDF describes:

40 cameras

10 intersections

200K+ annotated vehicle boxes 
SMART INDIA HACKATHON 2026

55. What is an annotated vehicle box?

In computer vision, a bounding box is a rectangle drawn around an object.

Example:

┌────────────────────────┐
│                        │
│      ┌─────────┐       │
│      │  CAR    │       │
│      └─────────┘       │
│                        │
└────────────────────────┘

The annotation tells the AI:

This rectangle contains a vehicle.

56. Spatial-temporal camera linking

The PDF references research on:

City-Scale Multi-Camera Vehicle Tracking (2024)

with spatial-temporal camera linking for cross-camera vehicle association. 
SMART INDIA HACKATHON 2026

Break it down:

Spatial

Where something is.

Temporal

When something happened.

Spatial-temporal

Combining:

WHERE + WHEN

This is fundamental to determining whether two camera sightings could represent the same vehicle movement.

57. Technology validation references

The PDF identifies:

PaddleOCR

Multilingual + Devanagari OCR support.

Apache Kafka

Distributed, durable and fault-tolerant event streaming.

PostGIS

Spatial database, indexing and GIS queries.

SMART INDIA HACKATHON 2026

58. Full abbreviation dictionary

Here's the important abbreviation list from the project and its technology stack:

Abbreviation	Full form	Meaning
SIH	Smart India Hackathon	National-level hackathon
ANPR	Automatic Number Plate Recognition	Automatically detects/reads vehicle plates
OCR	Optical Character Recognition	Converts image text into digital text
GIS	Geographic Information System	System for geographic/map-based data
GPS	Global Positioning System	Satellite-based location system
AI	Artificial Intelligence	Machines performing intelligent computational tasks
YOLO	You Only Look Once	Real-time object-detection model family
ONNX	Open Neural Network Exchange	Portable ML model representation/ecosystem
RTO	Regional Transport Office	Vehicle-registration/transport authority
OD	Origin-Destination	Where movement begins and ends
AMC	Annual Maintenance Contract	Ongoing maintenance/support arrangement
SLA	Service Level Agreement	Defined service/support commitments
PP-OCR	PaddlePaddle OCR model family	OCR model family from PaddleOCR
FPS	Frames Per Second	Number of video frames processed/displayed per second
AI Worker	Artificial Intelligence Worker	Compute process responsible for AI tasks
59. Complex terminology dictionary
Trajectory

The path followed by a moving object over time.

Multi-camera

Using multiple cameras as one coordinated system.

Cross-camera association

Determining whether observations from different cameras belong to the same vehicle.

Spatial

Related to physical location.

Temporal

Related to time.

Spatial-temporal

Combining location and time.

Geospatial

Information associated with geographical locations.

Infrastructure

The underlying technical systems/equipment required to operate something.

Distributed

Workload spread across multiple machines/processes.

Fault tolerance

Ability to continue operating despite component failures.

Resilient

Able to continue/recover when problems occur.

Buffering

Temporarily storing data before it is processed.

Partitioning

Dividing data streams into separate sections for parallel processing.

Scalability

Ability to handle increasing workload.

Inference

Running a trained AI model to produce predictions.

Detection

Finding an object in an image/video.

Recognition

Identifying what the detected object/text represents.

Confidence score

Numerical indication of how strongly an AI system believes its prediction.

Temporal fusion

Combining observations from multiple points in time.

Normalization

Converting information into a consistent format/reference.

Calibration

Adjusting a system so its measurements are accurate/consistent.

Topology

The structure and connectivity of elements in a network.

Network routing

Finding paths through a network such as roads.

Route density

How heavily particular routes/road segments are being used.

Anomaly

A deviation from an expected pattern.

Behavioral anomaly

Unexpected behavior/movement pattern.

Situational awareness

Understanding the current situation across an environment.

Evidence trail

A chronological record supporting an observation or investigation.

Reproducible deployment

Ability to deploy software consistently across environments.

Open-source

Software whose source code is available under an applicable open-source license.

60. The four major engineering challenges

The PDF essentially identifies four core engineering problems:

1. Recognition
Bad lighting
Rain
Blur
Dirty/damaged plate
Bad angle

Solution:

Preprocessing
+
PaddleOCR
+
RTO validation
+
Temporal fusion

SMART INDIA HACKATHON 2026

2. Synchronization

Problem:

Camera A = wrong clock
Camera B = different clock
Camera C = different clock

Solution:

Timestamp normalization
+
Active camera time calibration

SMART INDIA HACKATHON 2026

3. Scale

Problem:

Many cameras
×
Many lanes
×
Many frames
=
Huge data volume

Solution:

Frame sampling
+
Kafka buffering
+
Distributed AI workers

SMART INDIA HACKATHON 2026

4. Cross-camera tracking

Problem:

Vehicle disappears between cameras

Solution:

Plate ID
+
Camera topology
+
Travel time
+
Network routing

SMART INDIA HACKATHON 2026

61. What makes MARG DRISHTI different?

The important distinction isn't simply:

"We use AI to read number plates."

ANPR already does that.

The stronger proposition is:

ANPR
   +
Multi-camera association
   +
Time
   +
Location
   +
Road network
   +
Traffic analytics
   +
Real-time alerts
   +
Evidence

That turns individual detections into city-wide vehicle intelligence.

62. What the final dashboard could conceptually show

A city authority could have something like:

┌───────────────────────────────────────────────┐
│              MARG DRISHTI                     │
├───────────────────────────────────────────────┤
│ Search Plate: [ GJ01AB1234 ]   [SEARCH]      │
├───────────────────────────────────────────────┤
│                                               │
│                  CITY MAP                     │
│                                               │
│       ●──────●────────●                       │
│       A      B        C                       │
│                         \                     │
│                          ● D                  │
│                                               │
├───────────────────────────────────────────────┤
│ VEHICLE TIMELINE                              │
│                                               │
│ 10:02  Camera A                               │
│ 10:11  Camera B                               │
│ 10:20  Camera C                               │
│ 10:35  Camera D                               │
├───────────────────────────────────────────────┤
│ OCR Confidence: 97.4%                         │
│ Route: 12.4 km                                │
│ Estimated travel time: 33 min                 │
│                                               │
│ [VIEW IMAGE EVIDENCE]                         │
└───────────────────────────────────────────────┘

This illustrates the concepts in the PDF; the PDF itself does not provide this exact dashboard design.

63. End-to-end example

Let's take a hypothetical vehicle:

GJ01AB1234

Step 1 — Camera detection

Camera 01 detects vehicle.

Time: 08:00
Camera: C01
Step 2 — Vehicle detection

YOLO detects the vehicle.

Step 3 — Plate extraction

The plate region is cropped.

Step 4 — OCR

PaddleOCR reads:

GJ01AB1234
Step 5 — Confidence
Confidence = 97%
Step 6 — Validation

RTO-related validation is applied.

Step 7 — Event

System creates a structured event.

{
 vehicle/plate,
 camera,
 timestamp,
 GPS,
 confidence,
 image crop
}
Step 8 — Kafka

The event enters Kafka.

Step 9 — Another camera

Camera C05 detects the same plate.

Step 10 — Association

System evaluates:

Plate ID
+
Time difference
+
Camera topology
+
Travel time
+
Road network
Step 11 — Route reconstruction

PostGIS/pgRouting helps map the plausible road path.

Step 12 — Dashboard

Authority sees:

C01 → C03 → C05 → C09

on the city map.

That is the MARG DRISHTI concept in action.

64. One crucial distinction for your SIH presentation

If you're presenting this to judges, don't describe the project merely as:

"An AI-based number plate detection system."

That makes it sound ordinary.

A much stronger conceptual description is:

"A city-wide AI engine that converts independent ANPR observations from distributed cameras into a continuous, road-aware vehicle trajectory and urban traffic intelligence layer."

That captures the project's actual differentiating idea.

65. The entire project in one sentence

MARG DRISHTI takes vehicle detections from distributed CCTV/ANPR cameras, uses AI/OCR to identify plates, combines time and location information to associate sightings across cameras, uses PostGIS/pgRouting to reconstruct realistic road journeys, and turns those observations into real-time alerts and city-wide traffic analytics.

That is the core of all six pages of the PDF. 
SMART INDIA HACKATHON 2026

66. Technology stack — memorize this

For a presentation/viva, remember this chain:

Camera → YOLO → Image Preprocessing → PaddleOCR → RTO Validation → Temporal Fusion → Kafka → AI Workers → Cross-Camera Tracking → PostGIS/pgRouting → GIS Dashboard

And the major output categories:

Trajectory + Alerts + Traffic Analytics + Evidence

67. Most important terms to know for a judge's Q&A

If you're preparing for SIH judging, I'd prioritize understanding these 15:

ANPR — Automatic Number Plate Recognition
OCR — Optical Character Recognition
Cross-camera tracking
Trajectory reconstruction
Spatial-temporal association
PostGIS
pgRouting
GIS
Kafka
Temporal fusion
Timestamp normalization
Camera topology
OD analytics
Route anomaly
Evidence-backed intelligence

The PDF's central technical challenge is essentially:

How do we reliably transform independent observations from many imperfect cameras into one trustworthy, time-consistent, road-aware journey?

And its proposed answer is the combination of plate identity + OCR confidence + timestamps + camera topology + travel time + routing + GIS + Kafka-based distributed processing. 
SMART INDIA HACKATHON 2026

One important note: the PDF gives the proposed architecture and technology choices, but it does not provide implementation-level details such as exact APIs, database schema, Kafka topic names, model weights, hardware specifications, tracking algorithm pseudocode, or exact accuracy benchmarks. I have deliberately not invented those details; where I've illustrated how something could work, I've marked it as a conceptual example rather than claiming it is specified in the PDF.